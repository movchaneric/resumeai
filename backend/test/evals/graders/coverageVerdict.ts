import type { CoverageVerdict } from "@resume-ai/shared";
import type { Grader } from "../evalCase.js";

const allowedOf = (expected: CoverageVerdict | CoverageVerdict[]): CoverageVerdict[] => (Array.isArray(expected) ? expected : [expected]);

/** Each Requirement named in the expectations has a Coverage verdict in its allowed set. */
export const coverageVerdictGrader: Grader = (evalCase, output) => {
  const expected = evalCase.expectations.coverage;
  if (expected === undefined) return { pass: true, critique: "no Coverage expectation" };
  const problems = Object.entries(expected).flatMap(([requirementId, want]) => {
    const allowed = allowedOf(want);
    const got = output.coverage.find((c) => c.requirementId === requirementId)?.verdict;
    if (got === undefined) return [`${requirementId}: no verdict (allowed ${allowed.join(" or ")})`];
    return allowed.includes(got) ? [] : [`${requirementId}: got ${got}, allowed ${allowed.join(" or ")}`];
  });
  return problems.length === 0 ? { pass: true, critique: "all verdicts allowed" } : { pass: false, critique: problems.join("; ") };
};
