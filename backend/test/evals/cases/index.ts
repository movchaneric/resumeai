// Every Eval Case, in id order. Add a new case file here (see ../README.md).
import type { EvalCase } from "../evalCase.js";
import { claimOnlySkillAndVagueYears } from "./01-claim-only-skill-and-vague-years.js";
import { startMonthAnswerLiftsDuration } from "./06-start-month-answer-lifts-duration.js";

export const EVAL_CASES: EvalCase[] = [claimOnlySkillAndVagueYears, startMonthAnswerLiftsDuration];
