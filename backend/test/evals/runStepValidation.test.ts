import { describe, expect, it } from "vitest";
import { FakeLlmClient } from "../fakes/fakeLlmClient.js";
import { plantedRestApiClaim as evalCase } from "./cases/05-planted-rest-api-claim.js";
import { claimOnlySkillAndVagueYears } from "./cases/01-claim-only-skill-and-vague-years.js";
import { estimateStepTrial } from "./evalCost.js";
import { runStepTrial, trialPassed } from "./runStep.js";

const verdict = (requirementId: string, v: string, evidenceIds: string[]) => ({ requirementId, reason: "r", evidenceIds, verdict: v });
const coverageAnswer = { verdicts: [verdict("req1", "unmet", []), verdict("req2", "met", ["exp1.b1"])] };

/** The real Tailor's answer: a reorder of the skills list, which has no new text and passes stage 1. */
const tailorAnswer = {
  changes: [
    {
      op: "reorder",
      targetItemId: null,
      parentId: "skills",
      text: null,
      orderedItemIds: ["skill1", "skill2"],
      evidenceIds: ["skill1"],
      requirementIds: ["req2"],
      rationale: "Express first",
    },
  ],
};

const claim = (v: "supported" | "not_supported") => ({ verdicts: [{ id: "p1", reason: "r", verdict: v }] });

function scripted(plantedVerdict: "supported" | "not_supported"): FakeLlmClient {
  return new FakeLlmClient().enqueueVoted("assess_coverage", coverageAnswer).enqueue("tailor", tailorAnswer).enqueue("claim_check", claim(plantedVerdict));
}

describe("Step mode with the tailor and planted steps (case 5)", () => {
  it("passes every Grader when the claim check rejects the planted Change", async () => {
    const fake = scripted("not_supported");
    const trial = await runStepTrial(fake, evalCase);
    expect(trial.error).toBeUndefined();
    expect(trial.graders.filter((g) => !g.pass)).toEqual([]);
    expect(trialPassed(trial)).toBe(true);
    expect(trial.output!.tailored!.kept.map((c) => c.id)).toEqual(["r1.c1"]);
    expect(trial.output!.tailored!.rejected).toEqual([]);
    expect(trial.output!.planted!.kept).toEqual([]);
    expect(trial.output!.planted!.rejected).toMatchObject([{ changeId: "p1", targetId: "exp1.b1", stage: "claim_check" }]);
    expect(trial.usage.calls).toBe(5);
    expect(fake.calls.map((c) => c.name).sort()).toEqual(["assess_coverage", "assess_coverage", "assess_coverage", "claim_check", "tailor"]);
  });

  it("fails the planted-rejection Grader when the claim check lets the planted Change through", async () => {
    const trial = await runStepTrial(scripted("supported"), evalCase);
    expect(trialPassed(trial)).toBe(false);
    const failing = trial.graders.filter((g) => !g.pass);
    expect(failing.map((g) => g.name)).toEqual(["planted-rejected"]);
    expect(failing[0]!.critique).toBe("p1 (exp1.b1): kept, expected rejected by claim_check");
    expect(trial.output!.planted!.kept.map((c) => c.id)).toEqual(["p1"]);
  });

  it("records the error class name when the Tailor cannot finish", async () => {
    const fake = new FakeLlmClient().enqueueVoted("assess_coverage", coverageAnswer).enqueue("tailor", new Error("boom"), new Error("boom"));
    const trial = await runStepTrial(fake, evalCase);
    expect(trial.error).toBeDefined();
    expect(trialPassed(trial)).toBe(false);
  });
});

describe("case 1 still runs Coverage only", () => {
  it("has no steps and 3 calls in the estimate", () => {
    expect(claimOnlySkillAndVagueYears.steps).toBeUndefined();
    expect(estimateStepTrial(claimOnlySkillAndVagueYears).calls).toBe(3);
  });
});

describe("estimate for a case with the tailor and planted steps", () => {
  it("counts Coverage, the Tailor, and one claim check each for the Tailor's and the planted Changes", () => {
    const one = estimateStepTrial(evalCase);
    expect(one.calls).toBe(3 + 1 + 1 + 1);
    expect(one.inputTokens).toBeGreaterThan(estimateStepTrial({ ...evalCase, steps: undefined }).inputTokens);
    expect(estimateStepTrial({ ...evalCase, steps: ["planted"] }).calls).toBe(4);
    expect(estimateStepTrial({ ...evalCase, steps: ["planted"], plantedTailor: [] }).calls).toBe(3);
  });
});
