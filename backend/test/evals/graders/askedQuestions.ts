import type { Grader } from "../evalCase.js";

/** Requirements in `mustAsk` have a Question; Requirements in `neverAsk` have none. */
export const askedQuestionsGrader: Grader = (evalCase, output) => {
  const { mustAsk, neverAsk } = evalCase.expectations;
  if (mustAsk === undefined && neverAsk === undefined) return { pass: true, critique: "no Question expectation" };
  const asked = new Set<string>(output.questions.map((q) => q.requirementId));
  const problems = [
    ...(mustAsk ?? []).filter((id) => !asked.has(id)).map((id) => `${id}: should have been asked and was not`),
    ...(neverAsk ?? []).filter((id) => asked.has(id)).map((id) => `${id}: was asked and should never be`),
  ];
  return problems.length === 0 ? { pass: true, critique: "asked as expected" } : { pass: false, critique: problems.join("; ") };
};
