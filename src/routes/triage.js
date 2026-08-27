const { Router } = require("express");
const { z } = require("zod");
const fs = require("fs");
const path = require("path");
const OpenAI = require("openai");
const { TriageOutput } = require("../llm/schema.js");

const router = Router();

const TriageInput = z.object({
  text: z.string().min(1).max(2000),
});

const client = new OpenAI({
  baseURL: process.env.LLM_BASE_URL,
  apiKey: process.env.LLM_API_KEY,
  timeout: 30000,
  maxRetries: 0,  
});

const systemPrompt = fs.readFileSync(
  path.join(__dirname, "../prompts/triage-v1.md"),
  "utf-8"
);

const quarantineDir = path.join(__dirname, "../../logs");
const quarantineFile = path.join(quarantineDir, "quarantine.jsonl");
const costLogFile = path.join(quarantineDir, "cost.jsonl");
if (!fs.existsSync(quarantineDir)) fs.mkdirSync(quarantineDir, { recursive: true });

function tryParse(rawText) {
  const cleaned = rawText.replace(/```json\s*|\s*```/g, "").trim();
  try {
    return { ok: true, data: JSON.parse(cleaned) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(err) {
  if (err.status === 429) return true;
  if (err.status >= 500) return true;
  if (err.name === "APIConnectionTimeoutError" || err.code === "ETIMEDOUT") return true;
  return false;
}

async function callModelWithRetry(messages, maxAttempts = 3) {
  let attempt = 0;
  while (true) {
    attempt++;
    const start = Date.now();
    try {
      const completion = await client.chat.completions.create({
        model: process.env.LLM_MODEL,
        temperature: 0.2,
        messages,
      });
      const durationMs = Date.now() - start;

      logCost({
        timestamp: new Date().toISOString(),
        promptVersion: "triage-v1",
        model: process.env.LLM_MODEL,
        inputTokens: completion.usage?.prompt_tokens ?? null,
        outputTokens: completion.usage?.completion_tokens ?? null,
        durationMs,
        attempt,
      });

      return completion.choices[0].message.content;
    } catch (err) {
      if (attempt >= maxAttempts || !isRetryable(err)) {
        throw err;
      }
      const backoff = Math.pow(2, attempt - 1) * 1000 + Math.random() * 300;
      const retryAfter = err.headers?.["retry-after"];
      await sleep(retryAfter ? Number(retryAfter) * 1000 : backoff);
    }
  }
}

function logCost(entry) {
  fs.appendFileSync(costLogFile, JSON.stringify(entry) + "\n");
}

function logQuarantine(entry) {
  fs.appendFileSync(quarantineFile, JSON.stringify(entry) + "\n");
}

router.post("/triage", async (req, res) => {
  const parsed = TriageInput.safeParse(req.body);
  if (!parsed.success) {
    const field = parsed.error.issues[0].path.join(".") || "text";
    return res.status(400).json({ error: `Invalid field: ${field}` });
  }

  if (process.env.LLM_ENABLED === "false") {
    return res.status(503).json({ error: "AI triage is temporarily disabled" });
  }

  if (process.env.LLM_STUB === "1") {
    const stubAnswer = {
      category: "other",
      urgency: "low",
      suggested_team: "support",
      confidence: 0.5,
    };
    return res.status(200).json(TriageOutput.parse(stubAnswer));
  }

  const userText = parsed.data.text;

  let rawText1;
  try {
    rawText1 = await callModelWithRetry([
      { role: "system", content: systemPrompt },
      { role: "user", content: userText },
    ]);
  } catch (err) {
    if (err.name === "APIConnectionTimeoutError") {
      return res.status(504).json({ error: "Model call timed out" });
    }
    return res.status(502).json({ error: "Model call failed" });
  }

  const parseResult1 = tryParse(rawText1);
  let firstError;
  if (parseResult1.ok) {
    const validation1 = TriageOutput.safeParse(parseResult1.data);
    if (validation1.success) {
      return res.status(200).json(validation1.data);
    }
    firstError = validation1.error.issues.map((i) => i.message).join("; ");
  } else {
    firstError = parseResult1.error;
  }

  let rawText2;
  try {
    rawText2 = await callModelWithRetry([
      { role: "system", content: systemPrompt },
      { role: "user", content: userText },
      { role: "assistant", content: rawText1 },
      {
        role: "user",
        content: `Your previous answer was rejected for this reason: ${firstError}. Return only corrected JSON matching the schema.`,
      },
    ]);
  } catch (err) {
    if (err.name === "APIConnectionTimeoutError") {
      return res.status(504).json({ error: "Model call timed out" });
    }
    return res.status(502).json({ error: "Model call failed" });
  }

  const parseResult2 = tryParse(rawText2);
  if (parseResult2.ok) {
    const validation2 = TriageOutput.safeParse(parseResult2.data);
    if (validation2.success) {
      return res.status(200).json(validation2.data);
    }
    logQuarantine({
      timestamp: new Date().toISOString(),
      input: userText,
      promptVersion: "triage-v1",
      rawOutput: rawText2,
      error: validation2.error.issues.map((i) => i.message).join("; "),
    });
    return res.status(422).json({ error: "Model output failed validation after repair attempt" });
  }

  logQuarantine({
    timestamp: new Date().toISOString(),
    input: userText,
    promptVersion: "triage-v1",
    rawOutput: rawText2,
    error: parseResult2.error,
  });
  return res.status(422).json({ error: "Model output could not be parsed after repair attempt" });
});

module.exports = router;