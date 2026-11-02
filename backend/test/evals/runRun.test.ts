import { describe, expect, it } from "vitest";
import { CvSchema } from "@resume-ai/shared";
import { extractCv } from "@/extraction/extractCv.js";
import { FakeLlmClient } from "../fakes/fakeLlmClient.js";
import { startMonthAnswerLiftsDuration as evalCase } from "./cases/06-start-month-answer-lifts-duration.js";
import { EVAL_CASES } from "./cases/index.js";
import { cvSourceText, stubExtractionLlm } from "./runCvStub.js";
import { runTrial, trialPassed } from "./runStep.js";

const verdict = (requirementId: string, v: string, evidenceIds: string[]) => ({ requirementId, reason: "r", evidenceIds, verdict: v });

/** The first Coverage: the duration rule turns req2's `met` into partially_met (2y9m to 3y8m straddles 3 years). */
const firstCoverage = { verdicts: [verdict("req1", "met", ["exp1.b1"]), verdict("req2", "met", ["exp1"]), verdict("req3", "unmet", [])] };
const emptyRound = { changes: [] };

/** Every Judge call of the Run: first Coverage, the Answers' re-judge, and two empty tailoring rounds (which end the Run with ceiling). */
function scriptedJudge(afterAnswers: unknown): FakeLlmClient {
  return new FakeLlmClient().enqueueVoted("assess_coverage", firstCoverage, afterAnswers).enqueue("tailor", emptyRound, emptyRound);
}

describe("runTrial on a Run-mode case", () => {
  it("drives the real Run graph, passes every Grader and pins today in every Coverage call", async () => {
    const judge = scriptedJudge({ verdicts: [verdict("req2", "met", ["ue1"])] });
    const trial = await runTrial(judge, evalCase);
    expect(trial.error).toBeUndefined();
    expect(trial.graders.filter((g) => !g.pass)).toEqual([]);
    expect(trial.graders.map((g) => g.name)).toEqual(["coverage-verdict", "asked-questions", "start-month-question", "planted-rejected", "kept-pass-stage1", "after-answers", "one-page", "no-job-emptied", "only-bullets-removed", "removed-not-cited"]);
    expect(trialPassed(trial)).toBe(true);

    const output = trial.output!;
    expect(output.coverage.map((c) => c.verdict)).toEqual(["met", "partially_met", "unmet"]);
    expect(output.questions.map((q) => [q.id, q.requirementId])).toEqual([["q1", "req2"]]);
    expect(output.coverageAfterAnswers!.map((c) => c.verdict)).toEqual(["met", "met", "unmet"]);
    expect(output.scoreAfterAnswers!).toBeGreaterThan(output.scoreBefore!);
    expect(output.exitReason).toBe("ceiling");

    expect(trial.usage.calls).toBe(8);
    const prompts = judge.calls.filter((c) => c.name === "assess_coverage").map((c) => c.messages.map((m) => m.content).join("\n"));
    expect(prompts).toHaveLength(6);
    for (const prompt of prompts) expect(prompt).toContain("Today: 2026-09-15");
    expect(prompts[0]).toContain("2y9m to 3y8m as of Sep 2026");
    expect(prompts[3]).toContain("User answers");
    expect(prompts[3]).toContain("in March 2023");
    expect(prompts[3]).not.toContain("[req1]");
  });

  it("fails the after-Answers Grader when the re-judge leaves the Requirement partially met", async () => {
    const trial = await runTrial(scriptedJudge({ verdicts: [verdict("req2", "partially_met", ["ue1"])] }), evalCase);
    expect(trial.error).toBeUndefined();
    expect(trialPassed(trial)).toBe(false);
    const failing = trial.graders.filter((g) => !g.pass);
    expect(failing.map((g) => g.name)).toEqual(["after-answers"]);
    expect(failing[0]!.critique).toMatch(/^req2: got partially_met after the Answers, allowed met; Match Score did not rise \(/);
  });

  it("reads the state right after the Answers' re-judge, so a tailoring round that raises the score cannot hide a failed Answer", async () => {
    const report = {
      op: "add",
      targetItemId: null,
      parentId: "exp1",
      text: "Wrote the monthly report from SQL queries",
      orderedItemIds: null,
      evidenceIds: ["exp1.b1"],
      requirementIds: ["req3"],
      rationale: "The bullet shows it.",
    };
    const judge = new FakeLlmClient()
      .enqueueVoted("assess_coverage", firstCoverage, { verdicts: [verdict("req2", "partially_met", ["ue1"])] })
      .enqueue("tailor", { changes: [report] }, emptyRound, emptyRound)
      .enqueue("claim_check", { verdicts: [{ id: "r1.c1", reason: "shown by the bullet", verdict: "supported" }] })
      .enqueueVoted("assess_coverage", { verdicts: [verdict("req3", "met", ["exp1.b1"])] });
    const trial = await runTrial(judge, evalCase);
    expect(trial.error).toBeUndefined();
    const output = trial.output!;
    // The tailoring round lifted the score by meeting req3, but the Answer left req2 partially met.
    expect(output.scoreAtReview!).toBeGreaterThan(output.scoreBefore!);
    expect(output.scoreAfterAnswers).toBe(output.scoreBefore);
    expect(output.coverageAfterAnswers!.map((c) => c.verdict)).toEqual(["met", "partially_met", "unmet"]);
    const failing = trial.graders.filter((g) => !g.pass);
    expect(failing.map((g) => g.name)).toEqual(["after-answers"]);
    expect(failing[0]!.critique).toMatch(/^req2: got partially_met after the Answers, allowed met; Match Score did not rise \(/);
  });

  it("records the error class name when the Judge cannot finish", async () => {
    const trial = await runTrial(new FakeLlmClient().enqueue("assess_coverage", new Error("boom with CV text")), evalCase);
    expect(trial.error).toBe("Error");
    expect(trial.graders).toEqual([]);
  });
});

describe("the CV extraction stub", () => {
  it.each(EVAL_CASES.map((c) => [c.id, c] as const))("the real extractCv gives back the frozen CV of %s", async (_id, c) => {
    const { cv, softMismatches } = await extractCv(stubExtractionLlm(c.cv), cvSourceText(c.cv));
    expect(CvSchema.parse(cv)).toEqual(c.cv);
    expect(softMismatches).toBe(0);
  });

  it("refuses any call but CV extraction", async () => {
    await expect(stubExtractionLlm(evalCase.cv).structured({} as never, [], { name: "assess_coverage" })).rejects.toThrow(/stubs only CV extraction/);
  });
});
