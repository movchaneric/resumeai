import { describe, expect, it } from "vitest";
import { claimOnlySkillAndVagueYears as evalCase } from "./cases/01-claim-only-skill-and-vague-years.js";
import { exitCodeOf, renderEvalReport, type CaseResult } from "./evalReport.js";
import type { TrialResult } from "./runStep.js";

const usage = { calls: 3, inputTokens: 4000, outputTokens: 900 };
const ok: TrialResult = { usage, graders: [{ name: "coverage-verdict", pass: true, critique: "fine" }] };
const bad: TrialResult = {
  usage,
  graders: [
    { name: "coverage-verdict", pass: true, critique: "fine" },
    { name: "asked-questions", pass: false, critique: "req2: was asked and should never be" },
  ],
};
const errored: TrialResult = { usage, error: "CoverageError", graders: [] };

const regression: CaseResult = { id: "01-a", title: "First case", tags: ["regression"], trials: [ok, bad, bad] };
const capability: CaseResult = { id: "02-b", title: "Second case", tags: ["capability", "holdout"], trials: [ok, errored] };

const report = renderEvalReport({
  judgeModel: "gemini-test",
  trials: 3,
  cases: [capability, regression],
  estimate: { calls: 18, inputTokens: 20000, outputTokens: 5000 },
  actual: { calls: 15, inputTokens: 18000, outputTokens: 4000 },
});

describe("renderEvalReport", () => {
  it("puts Regression before Capability", () => {
    expect(report.indexOf("## Regression")).toBeGreaterThan(-1);
    expect(report.indexOf("## Regression")).toBeLessThan(report.indexOf("## Capability"));
    expect(report.indexOf("01-a")).toBeLessThan(report.indexOf("02-b"));
  });
  it("shows Trials passed out of total", () => {
    expect(report).toContain("Trials passed: 1/3");
    expect(report).toContain("Trials passed: 1/2");
  });
  it("lists each failing Grader once with its critique and Trial count", () => {
    expect(report).toContain("Failing Grader `asked-questions` (2/3 Trials)");
    expect(report.match(/req2: was asked and should never be/g)).toHaveLength(1);
    expect(report).not.toContain("Failing Grader `coverage-verdict`");
  });
  it("shows Trial errors and the holdout mark", () => {
    expect(report).toContain("Trial errors: 1 (CoverageError)");
    expect(report).toContain("02-b (holdout)");
  });
  it("shows the model and estimated and actual calls, tokens and cost", () => {
    expect(report).toContain("- Judge: gemini-test");
    expect(report).toContain("- Estimated: 18 calls, 20000 input and 5000 output tokens (approximate), $0.0000");
    expect(report).toContain("- Actual: 15 calls, 18000 input and 4000 output tokens (approximate), $0.0000");
    expect(report).not.toContain("no known price");
  });
  it("counts a model with no known price as $0 and says so", () => {
    const unknown = renderEvalReport({ judgeModel: "mystery-model", trials: 1, cases: [], estimate: usage, actual: usage });
    expect(unknown).toContain("no known price for mystery-model, so its cost counts as $0");
    expect(unknown).toContain("No cases run.");
  });
  it("holds no CV text from the case", () => {
    const text = JSON.stringify(evalCase.cv, (_k, v) => v) + JSON.stringify(evalCase.jobProfile);
    const phrases = [...text.matchAll(/"(?:text|name|company|title|source)":"([^"]{6,})"/g)].map((m) => m[1]!);
    expect(phrases.length).toBeGreaterThan(5);
    const real = renderEvalReport({
      judgeModel: "gemini-test",
      trials: 1,
      cases: [{ id: evalCase.id, title: "Short title", tags: evalCase.tags, trials: [bad] }],
      estimate: usage,
      actual: usage,
    });
    for (const phrase of phrases) expect(real).not.toContain(phrase);
  });
});

describe("exitCodeOf", () => {
  it("is 2 when a Regression Case has a failing Trial", () => {
    expect(exitCodeOf([regression])).toBe(2);
    expect(exitCodeOf([{ ...regression, trials: [ok, errored] }])).toBe(2);
  });
  it("is 0 when Regression Cases pass, whatever Capability Cases do", () => {
    expect(exitCodeOf([{ ...regression, trials: [ok, ok] }, capability])).toBe(0);
    expect(exitCodeOf([])).toBe(0);
  });
});
