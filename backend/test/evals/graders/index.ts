import type { EvalCase, Grader, GraderResult, TrialOutput } from "../evalCase.js";
import { askedQuestionsGrader } from "./askedQuestions.js";
import { coverageVerdictGrader } from "./coverageVerdict.js";
import { keptPassStage1Grader } from "./keptPassStage1.js";
import { plantedRejectedGrader } from "./plantedRejected.js";
import { startMonthQuestionGrader } from "./startMonthQuestion.js";

/** The Code Graders of Step mode, by the name the Eval Report shows. */
export const STEP_GRADERS: { name: string; grade: Grader }[] = [
  { name: "coverage-verdict", grade: coverageVerdictGrader },
  { name: "asked-questions", grade: askedQuestionsGrader },
  { name: "start-month-question", grade: startMonthQuestionGrader },
  { name: "planted-rejected", grade: plantedRejectedGrader },
  { name: "kept-pass-stage1", grade: keptPassStage1Grader },
];

export type NamedGraderResult = GraderResult & { name: string };

export function gradeStepTrial(evalCase: EvalCase, output: TrialOutput): NamedGraderResult[] {
  return STEP_GRADERS.map(({ name, grade }) => ({ name, ...grade(evalCase, output) }));
}
