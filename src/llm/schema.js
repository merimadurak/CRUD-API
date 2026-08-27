const { z } = require("zod");

const TriageOutput = z.object({
  category: z.enum(["billing", "bug", "feature", "other"]),
  urgency: z.enum(["low", "normal", "high"]),
  suggested_team: z.enum(["support", "engineering", "sales"]),
  confidence: z.number().min(0).max(1),
});

module.exports = { TriageOutput };