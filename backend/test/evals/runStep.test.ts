import { describe, expect, it } from "vitest";
import { FakeLlmClient } from "../fakes/fakeLlmClient.js";
import { claimOnlySkillAndVagueYears as evalCase } from "./cases/01-claim-only-skill-and-vague-years.js";
import { countingLlm, runStepTrial, runTrial, trialPassed } from "./runStep.js";

const verdict = (requirementId: string, v: string, evidenceIds: string[]) => ({ requirementId, reason: "r", evidenceIds, verdict: v });

/** The answer a good Judge gives; the Claim and duration rules turn req2 and req3 into partially_met. */
const goodAnswer = { verdicts: [verdict("req1", "met", ["exp1.b1"]), verdict("req2", "met", ["skill2"]), verdict("req3", "met", ["exp1"])] };
const badAnswer = { verdicts: [verdict("req1", "met", ["exp1.b1"]), verdict("req2", "unmet", []), verdict("req3", "met", ["exp1"])] };

describe("runStepTrial on case 1", () => {
  it("passes every Grader with a good Judge and pins today in the prompt", async () => {
    const fake = new FakeLlmClient().enqueueVoted("assess_coverage", goodAnswer);
    const trial = await runStepTrial(fake, evalCase);
    expect(trial.error).toBeUndefined();
    expect(trial.graders.filter((g) => !g.pass)).toEqual([]);
    expect(trialPassed(trial)).toBe(true);
    expect(trial.output!.coverage.map((c) => c.verdict)).toEqual(["met", "partially_met", "partially_met"]);
    expect(trial.output!.questions.map((q) => q.requirementId)).toEqual(["req3"]);
    expect(trial.usage.calls).toBe(3);
    expect(trial.usage.inputTokens).toBeGreaterThan(0);
    expect(trial.usage.outputTokens).toBeGreaterThan(0);
    const prompt = fake.calls[0]!.messages.map((m) => m.content).join("\n");
    expect(prompt).toContain("Today: 2026-06-15");
    expect(prompt).toContain("1y6m to 2y5m as of Jun 2026");
  });

  it("fails the Graders when the Judge marks the skill unmet", async () => {
    const fake = new FakeLlmClient().enqueueVoted("assess_coverage", badAnswer);
    const trial = await runStepTrial(fake, evalCase);
    expect(trialPassed(trial)).toBe(false);
    const failing = trial.graders.filter((g) => !g.pass);
    expect(failing.map((g) => g.name)).toEqual(["coverage-verdict", "asked-questions"]);
    expect(failing[1]!.critique).toBe("req2: was asked and should never be");
  });

  it("records the error class name when Coverage cannot finish", async () => {
    const fake = new FakeLlmClient().enqueue("assess_coverage", new Error("boom with CV text"), new Error("x"), new Error("y"));
    const trial = await runStepTrial(fake, evalCase);
    expect(trial.error).toBe("Error");
    expect(trialPassed(trial)).toBe(false);
  });

  it("runs a Step-mode case as Step mode", async () => {
    const trial = await runTrial(new FakeLlmClient().enqueueVoted("assess_coverage", goodAnswer), evalCase);
    expect(trial.usage.calls).toBe(3);
    expect(trial.graders.map((g) => g.name)).toEqual(["coverage-verdict", "asked-questions", "start-month-question", "planted-rejected", "kept-pass-stage1"]);
  });
});

describe("countingLlm", () => {
  it("counts calls and approximate tokens", async () => {
    const fake = new FakeLlmClient().enqueue("x", { a: "12345678" });
    const counted = countingLlm(fake);
    await counted.llm.structured({} as never, [{ role: "user", content: "12345678" }], { name: "x" });
    expect(counted.usage()).toEqual({ calls: 1, inputTokens: 2, outputTokens: 4 });
  });
});
