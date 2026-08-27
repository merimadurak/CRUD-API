const { Router } = require("express");
const { z } = require("zod");
const { TriageOutput } = require("../llm/schema.js");

const router = Router();

const TriageInput = z.object({
  text: z.string().min(1).max(2000),
});

router.post("/triage", (req, res) => {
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

  return res.status(501).json({ error: "Not implemented yet" });
});

module.exports = router;