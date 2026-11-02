import type { EvalCase, Grader, GraderResult, TrialOutput } from "../evalCase.js";
import { afterAnswersGrader } from "./afterAnswers.js";
import { noEmptiedJobGrader, onePageGrader, onlyBulletsRemovedGrader, removedNotCitedGrader } from "./condensing.js";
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

/** Run mode: the Step Graders on the Questions Pause, the one on the state right after the Answers, then the Condensing ones on the Run's end state. */
export const RUN_GRADERS: { name: string; grade: Grader }[] = [
  ...STEP_GRADERS,
  { name: "after-answers", grade: afterAnswersGrader },
  { name: "one-page", grade: onePageGrader },
  { name: "no-job-emptied", grade: noEmptiedJobGrader },
  { name: "only-bullets-removed", grade: onlyBulletsRemovedGrader },
  { name: "removed-not-cited", grade: removedNotCitedGrader },
];

export type NamedGraderResult = GraderResult & { name: string };

export function gradeStepTrial(evalCase: EvalCase, output: TrialOutput): NamedGraderResult[] {
  return STEP_GRADERS.map(({ name, grade }) => ({ name, ...grade(evalCase, output) }));
}

export function gradeRunTrial(evalCase: EvalCase, output: TrialOutput): NamedGraderResult[] {
  return RUN_GRADERS.map(({ name, grade }) => ({ name, ...grade(evalCase, output) }));
}
