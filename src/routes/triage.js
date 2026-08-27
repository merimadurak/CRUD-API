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

  const completion = await client.chat.completions.create({
    model: process.env.LLM_MODEL,
    temperature: 0.2,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: parsed.data.text },
    ],
  });

  const rawText = completion.choices[0].message.content;
  return res.status(200).json({ raw: rawText });
});

module.exports = router;