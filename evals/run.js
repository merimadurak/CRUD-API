const fs = require("fs");
const path = require("path");

const casesPath = path.join(__dirname, "cases.json");
const cases = JSON.parse(fs.readFileSync(casesPath, "utf-8"));

const ENDPOINT = "http://localhost:3000/triage";

async function runCase(testCase) {
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: testCase.input }),
    });

    const status = res.status;
    const body = await res.json();

    if (status !== 200) {
      return {
        input: testCase.input,
        expected: testCase.expected_category,
        actual: null,
        pass: false,
        note: `HTTP ${status}: ${body.error || "unknown error"}`,
      };
    }

    const pass = body.category === testCase.expected_category;
    return {
      input: testCase.input,
      expected: testCase.expected_category,
      actual: body.category,
      pass,
      note: pass ? "" : "category mismatch",
    };
  } catch (err) {
    return {
      input: testCase.input,
      expected: testCase.expected_category,
      actual: null,
      pass: false,
      note: `Request failed: ${err.message}`,
    };
  }
}

async function main() {
  const results = [];
  for (const testCase of cases) {
    const result = await runCase(testCase);
    results.push(result);
    console.log(
      `${result.pass ? "✅" : "❌"} "${result.input}" → expected: ${result.expected}, got: ${result.actual} ${result.note}`
    );
  }

  const passed = results.filter((r) => r.pass).length;
  console.log(`\n${passed} / ${results.length} passed (${Math.round((passed / results.length) * 100)}%)`);

  const failed = results.filter((r) => !r.pass);
  if (failed.length > 0) {
    console.log("\nFailed cases:");
    failed.forEach((f) => console.log(`  - "${f.input}" (expected ${f.expected}, got ${f.actual})`));
  }
}

main();