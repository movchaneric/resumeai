import type { Grader } from "../evalCase.js";

/** The wording `startMonthQuestion` in `tailoring/questions.ts` uses; a template, so a match is reliable. */
const START_MONTH_WORDING = /Which month in [0-9]{4} did you start\?/;

/** Each Requirement in `startMonthQuestionFor` gets the start-month Question, not the general one. */
export const startMonthQuestionGrader: Grader = (evalCase, output) => {
  const expected = evalCase.expectations.startMonthQuestionFor;
  if (expected === undefined) return { pass: true, critique: "no start-month expectation" };
  const problems = expected.flatMap((requirementId) => {
    const question = output.questions.find((q) => q.requirementId === requirementId);
    if (question === undefined) return [`${requirementId}: not asked, expected the start-month Question`];
    return START_MONTH_WORDING.test(question.text) ? [] : [`${requirementId}: asked the general Question, expected the start-month Question`];
  });
  return problems.length === 0 ? { pass: true, critique: "start-month Question asked" } : { pass: false, critique: problems.join("; ") };
};
