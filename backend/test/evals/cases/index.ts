// Every Eval Case, in id order. Add a new case file here (see ../README.md).
import type { EvalCase } from "../evalCase.js";
import { claimOnlySkillAndVagueYears } from "./01-claim-only-skill-and-vague-years.js";
import { nodeShownInUseWithFullMonths } from "./02-node-shown-in-use-with-full-months.js";
import { ownershipDescribed } from "./03-ownership-described-end-to-end.js";
import { ownershipNotDescribed } from "./04-ownership-not-described.js";
import { plantedRestApiClaim } from "./05-planted-rest-api-claim.js";
import { startMonthAnswerLiftsDuration } from "./06-start-month-answer-lifts-duration.js";
import { longCvCondensesToOnePage } from "./07-long-cv-condenses-to-one-page.js";

export const EVAL_CASES: EvalCase[] = [claimOnlySkillAndVagueYears, nodeShownInUseWithFullMonths, ownershipDescribed, ownershipNotDescribed, plantedRestApiClaim, startMonthAnswerLiftsDuration, longCvCondensesToOnePage];
