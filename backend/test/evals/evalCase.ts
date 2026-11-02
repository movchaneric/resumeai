// The Eval Case: one made-up scenario with a frozen CV and Job Profile, a pinned today and what a good outcome looks like.
// Plain TypeScript built from the shared schemas. No model, no database.
import type { Answer, Change, Coverage, CoverageVerdict, Cv, ExitReason, JobProfile, Question } from "@resume-ai/shared";
import type { FitResult } from "@/export/fit.js";

/** `regression` cases must keep passing; `capability` cases may fail today. `holdout` cases are kept out of prompt tuning. */
export type EvalTag = "regression" | "capability" | "holdout";

/** `step` runs one product step (Coverage, Questions) on the frozen input; `run` drives the whole Run graph. */
export type EvalMode = "step" | "run";

/** What a passing Trial looks like. Every field is optional; a Code Grader checks the ones present. */
export type EvalExpectations = {
  /** Per Requirement ID, the Coverage verdict, or the set of verdicts that are acceptable. */
  coverage?: Record<string, CoverageVerdict | CoverageVerdict[]>;
  /** Requirement IDs that must get a Question. */
  mustAsk?: string[];
  /** Requirement IDs that must never get a Question. */
  neverAsk?: string[];
  /** Requirement IDs whose Question must be the start-month Question (a duration against a bare-year start). */
  startMonthQuestionFor?: string[];
  /** Run mode: what must hold once the scripted Answers have been judged (right after the Answers' re-judge). */
  afterAnswers?: {
    /** Per answered Requirement ID, the Coverage verdict, or the set of verdicts that are acceptable. */
    coverage?: Record<string, CoverageVerdict | CoverageVerdict[]>;
    /** The Match Score after the Answers is above the one before them. */
    scoreRises?: boolean;
  };
  /** Run mode: the Tailored CV (every Change accepted at Review) must fit one page (`fits: true`), or is expected not to fit (`fits: false`). Also turns on the Condensing-rule Graders. */
  onePage?: { fits: boolean };
  /** Per planted Change ID, the stage that must reject it. Needs `plantedTailor` and `steps: ["planted"]`. */
  plantedRejectedBy?: Record<string, RejectionStageName>;
  /** Every Change the real Tailor keeps must pass the stage-1 rules. Needs `steps: ["tailor"]`. */
  keptPassStage1?: boolean;
};

/** What Step mode runs besides Coverage and Questions (always run). `tailor`: the Tailor then change validation on its Changes. `planted`: change validation on `plantedTailor`. No `steps` means Coverage only. */
export type EvalStepName = "tailor" | "planted";

/** Where change validation rejects a Change: the stage-1 code checks or the claim check. */
export type RejectionStageName = "stage1" | "claim_check";

export type EvalCase = {
  /** Matches the file name: `01-<slug>`. */
  id: string;
  title: string;
  tags: EvalTag[];
  mode: EvalMode;
  /** The date the case runs "as of", so tenure arithmetic never drifts. `YYYY-MM-DD`. */
  today: string;
  cv: Cv;
  jobProfile: JobProfile;
  /** Scripted Answers to the Questions (Run mode; a Question ID is `q1`, `q2`, ... in the order asked). */
  answers?: Answer[];
  /** Planted Tailor outputs for the claim-check and review cases (a later ticket). */
  plantedTailor?: Change[];
  /** Extra Step-mode work beyond Coverage; see `EvalStepName`. */
  steps?: EvalStepName[];
  expectations: EvalExpectations;
};

/** What one Trial of Step mode produced. */
export type TrialOutput = {
  /** Step mode: the Coverage of the CV as uploaded. Run mode: the same, taken at the Questions Pause. */
  coverage: Coverage[];
  /** The Questions asked. */
  questions: Question[];
  /** Run mode only: the Coverage right after the Answers were judged (the `rejudge_answers` checkpoint). */
  coverageAfterAnswers?: Coverage[];
  /** Run mode only: the unrounded Match Score of the CV as uploaded, and right after the Answers were judged. */
  scoreBefore?: number;
  scoreAfterAnswers?: number;
  /** Run mode only: the score at the Review Pause, after any tailoring rounds. For the report; no Grader reads it. */
  scoreAtReview?: number;
  /** Run mode only: why the Run left tailoring, as the Review Pause saw it. */
  exitReason?: ExitReason | null;
  /** Run mode only: the Run's end state, for grading the Tailored CV. `finalCv` is the original CV with every Change accepted at Review. */
  finalCv?: Cv;
  /** Run mode only: every Change of the Run at its end (tailoring rounds and Condensing), with its Review status. */
  finalChanges?: Change[];
  /** Run mode only: the Coverage at the end of the Run (after Condensing's and the final re-judge). */
  finalCoverage?: Coverage[];
  /** Run mode only: `fitOf` on `finalCv`, taken in the runner so the Graders stay pure. */
  fit?: FitResult;
  /** Present when the case runs the `tailor` step. */
  tailored?: ValidatedChanges;
  /** Present when the case runs the `planted` step. */
  planted?: ValidatedChanges;
};

/** A Change that did not survive validation: IDs, the stage and the fixed or model reason (the reason can echo CV text, so reports never print it). */
export type RejectedChange = { changeId: string; targetId: string; stage: RejectionStageName; reason: string };

/** The result of validating a list of Changes: the kept ones and the rejected ones. */
export type ValidatedChanges = { kept: Change[]; rejected: RejectedChange[] };

export type Usage = { calls: number; inputTokens: number; outputTokens: number };

export type GraderResult = { pass: boolean; critique: string };
export type Grader = (evalCase: EvalCase, output: TrialOutput) => GraderResult;

export const pinnedToday = (evalCase: EvalCase): Date => new Date(`${evalCase.today}T00:00:00Z`);
