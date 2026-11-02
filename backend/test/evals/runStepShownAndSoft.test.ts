import { describe, expect, it } from "vitest";
import { FakeLlmClient } from "../fakes/fakeLlmClient.js";
import { nodeShownInUseWithFullMonths as case2 } from "./cases/02-node-shown-in-use-with-full-months.js";
import { ownershipDescribed as case3 } from "./cases/03-ownership-described-end-to-end.js";
import { ownershipNotDescribed as case4 } from "./cases/04-ownership-not-described.js";
import { runStepTrial, trialPassed } from "./runStep.js";

const verdict = (requirementId: string, v: string, evidenceIds: string[]) => ({ requirementId, reason: "r", evidenceIds, verdict: v });
const failing = (trial: Awaited<ReturnType<typeof runStepTrial>>) => trial.graders.filter((g) => !g.pass);

describe("case 2 (shown in use, full months)", () => {
  it("passes every Grader with a good Judge: met, met, nobody asked", async () => {
    const fake = new FakeLlmClient().enqueueVoted("assess_coverage", { verdicts: [verdict("req1", "met", ["exp1.b1"]), verdict("req2", "met", ["exp1"])] });
    const trial = await runStepTrial(fake, case2);
    expect(trial.error).toBeUndefined();
    expect(failing(trial)).toEqual([]);
    expect(trialPassed(trial)).toBe(true);
    expect(trial.output!.coverage.map((c) => c.verdict)).toEqual(["met", "met"]);
    expect(trial.output!.questions).toEqual([]);
    const prompt = fake.calls[0]!.messages.map((m) => m.content).join("\n");
    expect(prompt).toContain("Today: 2026-06-15");
  });

  it("fails when a harsh Judge holds back req2 as partially_met", async () => {
    const fake = new FakeLlmClient().enqueueVoted("assess_coverage", { verdicts: [verdict("req1", "met", ["exp1.b1"]), verdict("req2", "partially_met", ["exp1"])] });
    const trial = await runStepTrial(fake, case2);
    expect(trialPassed(trial)).toBe(false);
    const bad = failing(trial);
    expect(bad.map((g) => g.name)).toEqual(["coverage-verdict", "asked-questions"]);
    expect(bad[0]!.critique).toBe("req2: got partially_met, allowed met");
    expect(bad[1]!.critique).toBe("req2: was asked and should never be");
  });
});

describe("case 3 (Soft Skill described)", () => {
  it("passes with a Judge that cites the describing bullet", async () => {
    const fake = new FakeLlmClient().enqueueVoted("assess_coverage", { verdicts: [verdict("req1", "met", ["exp1.b1"])] });
    const trial = await runStepTrial(fake, case3);
    expect(failing(trial)).toEqual([]);
    expect(trial.output!.coverage.map((c) => c.verdict)).toEqual(["met"]);
    expect(trial.output!.questions).toEqual([]);
  });

  it("fails on partially_met, which the Soft Skill rule turns into unmet", async () => {
    const fake = new FakeLlmClient().enqueueVoted("assess_coverage", { verdicts: [verdict("req1", "partially_met", ["exp1.b1"])] });
    const trial = await runStepTrial(fake, case3);
    expect(trialPassed(trial)).toBe(false);
    const bad = failing(trial);
    expect(bad.map((g) => g.name)).toEqual(["coverage-verdict", "asked-questions"]);
    expect(bad[0]!.critique).toBe("req1: got unmet, allowed met");
  });
});

describe("case 4 (Soft Skill not described)", () => {
  it("passes with an unmet Judge: unmet, and asked", async () => {
    const fake = new FakeLlmClient().enqueueVoted("assess_coverage", { verdicts: [verdict("req1", "unmet", [])] });
    const trial = await runStepTrial(fake, case4);
    expect(failing(trial)).toEqual([]);
    expect(trial.output!.coverage.map((c) => c.verdict)).toEqual(["unmet"]);
    expect(trial.output!.questions.map((q) => q.requirementId)).toEqual(["req1"]);
  });

  it("passes on partially_met too, because the Soft Skill rule turns it into unmet", async () => {
    const fake = new FakeLlmClient().enqueueVoted("assess_coverage", { verdicts: [verdict("req1", "partially_met", ["exp1.b1"])] });
    const trial = await runStepTrial(fake, case4);
    expect(failing(trial)).toEqual([]);
    expect(trial.output!.coverage.map((c) => c.verdict)).toEqual(["unmet"]);
  });

  it("fails when the Judge stretches a built-a-dashboard bullet into met", async () => {
    const fake = new FakeLlmClient().enqueueVoted("assess_coverage", { verdicts: [verdict("req1", "met", ["exp1.b1"])] });
    const trial = await runStepTrial(fake, case4);
    expect(trialPassed(trial)).toBe(false);
    const bad = failing(trial);
    expect(bad.map((g) => g.name)).toEqual(["coverage-verdict", "asked-questions"]);
    expect(bad[0]!.critique).toBe("req1: got met, allowed unmet");
  });
});
