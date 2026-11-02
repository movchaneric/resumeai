import { describe, expect, it } from "vitest";
import type { Coverage, CoverageVerdict, Question } from "@resume-ai/shared";
import { claimOnlySkillAndVagueYears as evalCase } from "./cases/01-claim-only-skill-and-vague-years.js";
import type { TrialOutput } from "./evalCase.js";
import { askedQuestionsGrader } from "./graders/askedQuestions.js";
import { coverageVerdictGrader } from "./graders/coverageVerdict.js";
import { startMonthQuestionGrader } from "./graders/startMonthQuestion.js";
import { gradeStepTrial } from "./graders/index.js";

const cov = (requirementId: string, verdict: Coverage["verdict"]) =>
  ({ requirementId, verdict, evidenceIds: verdict === "unmet" ? [] : ["exp1.b1"], reason: "r" }) as unknown as Coverage;
const question = (requirementId: string, text: string) => ({ id: "q1", requirementId, text }) as unknown as Question;

const START_MONTH = "Which month in 2024 did you start?";
const GENERAL = "Have you done this? Describe where and how.";

const good: TrialOutput = {
  coverage: [cov("req1", "met"), cov("req2", "partially_met"), cov("req3", "partially_met")],
  questions: [question("req3", START_MONTH)],
};

describe("coverageVerdictGrader", () => {
  it("passes when every verdict is allowed", () => {
    expect(coverageVerdictGrader(evalCase, good).pass).toBe(true);
  });
  it("fails and names the Requirement when a verdict is not allowed", () => {
    const result = coverageVerdictGrader(evalCase, { ...good, coverage: [cov("req1", "met"), cov("req2", "met"), cov("req3", "partially_met")] });
    expect(result.pass).toBe(false);
    expect(result.critique).toBe("req2: got met, allowed partially_met");
  });
  it("accepts any verdict of an allowed set", () => {
    const spread = { ...evalCase, expectations: { coverage: { req2: ["partially_met", "unmet"] as CoverageVerdict[] } } };
    expect(coverageVerdictGrader(spread, { ...good, coverage: [cov("req2", "unmet")] }).pass).toBe(true);
    expect(coverageVerdictGrader(spread, { ...good, coverage: [cov("req2", "met")] }).critique).toContain("allowed partially_met or unmet");
  });
  it("fails when a Requirement has no verdict", () => {
    expect(coverageVerdictGrader(evalCase, { ...good, coverage: [cov("req1", "met")] }).critique).toContain("req2: no verdict");
  });
});

describe("askedQuestionsGrader", () => {
  it("passes when req3 is asked and req1 and req2 are not", () => {
    expect(askedQuestionsGrader(evalCase, good).pass).toBe(true);
  });
  it("fails when a never-ask Requirement is asked", () => {
    const result = askedQuestionsGrader(evalCase, { ...good, questions: [question("req2", GENERAL), question("req3", START_MONTH)] });
    expect(result).toEqual({ pass: false, critique: "req2: was asked and should never be" });
  });
  it("fails when a must-ask Requirement is not asked", () => {
    const result = askedQuestionsGrader(evalCase, { ...good, questions: [] });
    expect(result).toEqual({ pass: false, critique: "req3: should have been asked and was not" });
  });
});

describe("startMonthQuestionGrader", () => {
  it("passes on the start-month Question", () => {
    expect(startMonthQuestionGrader(evalCase, good).pass).toBe(true);
  });
  it("fails on the general Question", () => {
    const result = startMonthQuestionGrader(evalCase, { ...good, questions: [question("req3", GENERAL)] });
    expect(result).toEqual({ pass: false, critique: "req3: asked the general Question, expected the start-month Question" });
  });
  it("fails when the Requirement is not asked", () => {
    expect(startMonthQuestionGrader(evalCase, { ...good, questions: [] }).critique).toContain("not asked");
  });
});

describe("gradeStepTrial", () => {
  it("returns one named result per Grader", () => {
    expect(gradeStepTrial(evalCase, good).map((g) => [g.name, g.pass])).toEqual([
      ["coverage-verdict", true],
      ["asked-questions", true],
      ["start-month-question", true],
    ]);
  });
});
