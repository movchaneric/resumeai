import type { CoverageVerdict } from "@resume-ai/shared";
import type { Grader } from "../evalCase.js";

const allowedOf = (expected: CoverageVerdict | CoverageVerdict[]): CoverageVerdict[] => (Array.isArray(expected) ? expected : [expected]);

/**
 * Run mode: after the Answers, each answered Requirement named in the expectations has an allowed verdict, and the Match Score rose.
 * The critique names Requirement IDs, verdicts and scores only.
 */
export const afterAnswersGrader: Grader = (evalCase, output) => {
  const expected = evalCase.expectations.afterAnswers;
  if (expected === undefined) return { pass: true, critique: "no after-Answers expectation" };
  const problems: string[] = [];
  for (const [requirementId, want] of Object.entries(expected.coverage ?? {})) {
    const allowed = allowedOf(want);
    const got = output.coverageAfterAnswers?.find((c) => c.requirementId === requirementId)?.verdict;
    if (got === undefined) problems.push(`${requirementId}: no verdict after the Answers (allowed ${allowed.join(" or ")})`);
    else if (!allowed.includes(got)) problems.push(`${requirementId}: got ${got} after the Answers, allowed ${allowed.join(" or ")}`);
  }
  if (expected.scoreRises === true) {
    const { scoreBefore, scoreAfterAnswers } = output;
    if (scoreBefore === undefined || scoreAfterAnswers === undefined) problems.push("no Match Score before or after the Answers");
    else if (!(scoreAfterAnswers > scoreBefore)) problems.push(`Match Score did not rise (${scoreBefore.toFixed(1)} before, ${scoreAfterAnswers.toFixed(1)} after)`);
  }
  return problems.length === 0 ? { pass: true, critique: "verdicts as expected and the Match Score rose" } : { pass: false, critique: problems.join("; ") };
};
