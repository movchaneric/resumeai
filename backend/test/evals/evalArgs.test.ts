import { describe, expect, it } from "vitest";
import { capRefusal, parseEvalArgs, selectCases } from "./evalArgs.js";
import { costUsd, estimateRun, estimateStepTrial } from "./evalCost.js";
import { EVAL_CASES } from "./cases/index.js";

describe("parseEvalArgs", () => {
  it("uses the defaults", () => {
    expect(parseEvalArgs([])).toEqual({ ok: true, trials: 3, maxCost: 5, maxCalls: 200, parallel: 2, help: false });
  });
  it("reads every option", () => {
    expect(parseEvalArgs(["--tag", "capability", "--case", "01-x", "--trials", "5", "--max-cost", "0.5", "--max-calls", "30", "--parallel", "1", "--out", "r.md"])).toEqual({
      ok: true, tag: "capability", caseId: "01-x", trials: 5, maxCost: 0.5, maxCalls: 30, parallel: 1, out: "r.md", help: false,
    });
  });
  it("reads --help", () => {
    expect(parseEvalArgs(["--help"])).toMatchObject({ ok: true, help: true });
  });
  it.each([["--tag", "other"], ["--trials", "0"], ["--trials", "x"], ["--max-cost", "-1"], ["--case"], ["--bogus"]])("rejects %s %s", (...args) => {
    expect(parseEvalArgs(args)).toEqual({ ok: false });
  });
});

describe("capRefusal", () => {
  const estimate = { calls: 9, inputTokens: 100, outputTokens: 100 };
  it("allows an estimate within both caps", () => {
    expect(capRefusal(estimate, 1, { maxCalls: 9, maxCost: 1 })).toBeNull();
  });
  it("refuses above the call cap", () => {
    expect(capRefusal(estimate, 0, { maxCalls: 8, maxCost: 5 })).toContain("--max-calls 8");
  });
  it("refuses above the cost cap", () => {
    expect(capRefusal(estimate, 2, { maxCalls: 200, maxCost: 1 })).toContain("--max-cost 1");
  });
});

describe("selectCases", () => {
  it("filters by tag and id and leaves out Run-mode cases", () => {
    expect(selectCases(EVAL_CASES, {}).length).toBe(EVAL_CASES.length);
    expect(selectCases(EVAL_CASES, { tag: "regression" })).toEqual([]);
    expect(selectCases(EVAL_CASES, { tag: "capability" })).toHaveLength(EVAL_CASES.length);
    expect(selectCases(EVAL_CASES, { caseId: EVAL_CASES[0]!.id })).toHaveLength(1);
    expect(selectCases([{ id: "a", tags: ["regression"], mode: "run" }], {})).toEqual([]);
  });
});

describe("estimates", () => {
  it("estimates three Coverage calls per Trial, and scales with Trials", () => {
    const one = estimateStepTrial(EVAL_CASES[0]!);
    expect(one.calls).toBe(3);
    expect(one.inputTokens).toBeGreaterThan(500);
    expect(estimateRun(EVAL_CASES, 4).calls).toBe(EVAL_CASES.reduce((sum, c) => sum + 4 * estimateStepTrial(c).calls, 0));
  });
  it("prices a free Gemini model at $0 and an unknown model at $0", () => {
    const usage = { calls: 1, inputTokens: 1_000_000, outputTokens: 1_000_000 };
    expect(costUsd("gemini-x", usage)).toBe(0);
    expect(costUsd("unknown", usage)).toBe(0);
  });
});
