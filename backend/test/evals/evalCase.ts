// The Eval Case: one made-up scenario with a frozen CV and Job Profile, a pinned today and what a good outcome looks like.
// Plain TypeScript built from the shared schemas. No model, no database.
import type { Answer, Change, Coverage, CoverageVerdict, Cv, JobProfile, Question } from "@resume-ai/shared";

/** `regression` cases must keep passing; `capability` cases may fail today. `holdout` cases are kept out of prompt tuning. */
export type EvalTag = "regression" | "capability" | "holdout";

/** `step` runs one product step (Coverage, Questions) on the frozen input; `run` drives the whole graph (a later ticket). */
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
};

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
  /** Scripted Answers to the Questions (used by Run mode, a later ticket). */
  answers?: Answer[];
  /** Planted Tailor outputs for the claim-check and review cases (a later ticket). */
  plantedTailor?: Change[];
  expectations: EvalExpectations;
};

/** What one Trial of Step mode produced. */
export type TrialOutput = {
  coverage: Coverage[];
  questions: Question[];
};

export type Usage = { calls: number; inputTokens: number; outputTokens: number };

export type GraderResult = { pass: boolean; critique: string };
export type Grader = (evalCase: EvalCase, output: TrialOutput) => GraderResult;

export const pinnedToday = (evalCase: EvalCase): Date => new Date(`${evalCase.today}T00:00:00Z`);
