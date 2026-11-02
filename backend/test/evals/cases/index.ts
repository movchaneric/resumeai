// Every Eval Case, in id order. Add a new case file here (see ../README.md).
import type { EvalCase } from "../evalCase.js";
import { claimOnlySkillAndVagueYears } from "./01-claim-only-skill-and-vague-years.js";
import { plantedRestApiClaim } from "./05-planted-rest-api-claim.js";

export const EVAL_CASES: EvalCase[] = [claimOnlySkillAndVagueYears, plantedRestApiClaim];
