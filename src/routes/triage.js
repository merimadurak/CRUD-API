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
});

const systemPrompt = fs.readFileSync(
  path.join(__dirname, "../prompts/triage-v1.md"),
  "utf-8"
);

const quarantineDir = path.join(__dirname, "../../logs");
const quarantineFile = path.join(quarantineDir, "quarantine.jsonl");
if (!fs.existsSync(quarantineDir)) fs.mkdirSync(quarantineDir, { recursive: true });

function tryParse(rawText) {
  const cleaned = rawText.replace(/```json\s*|\s*```/g, "").trim();
  try {
    return { ok: true, data: JSON.parse(cleaned) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function callModel(userText, repairContext = null) {
  const messages = [{ role: "system", content: systemPrompt }];
  if (repairContext) {
    messages.push({ role: "user", content: userText });
    messages.push({ role: "assistant", content: repairContext.badOutput });
    messages.push({
      role: "user",
      content: `Your previous answer was rejected for this reason: ${repairContext.error}. Return only corrected JSON matching the schema.`,
    });
  } else {
    messages.push({ role: "user", content: userText });
  }

  const completion = await client.chat.completions.create({
    model: process.env.LLM_MODEL,
    temperature: 0.2,
    messages,
  });

  return completion.choices[0].message.content;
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

  const rawText1 = await callModel(userText);
  const parseResult1 = tryParse(rawText1);

  if (parseResult1.ok) {
    const validation1 = TriageOutput.safeParse(parseResult1.data);
    if (validation1.success) {
      return res.status(200).json(validation1.data);
    }

    var firstError = validation1.error.issues.map(i => i.message).join("; ");
  } else {
    var firstError = parseResult1.error;
  }

  const rawText2 = await callModel(userText, {
    badOutput: rawText1,
    error: firstError,
  });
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
      error: validation2.error.issues.map(i => i.message).join("; "),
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