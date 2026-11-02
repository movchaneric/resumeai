import { stage1Checks } from "@/tailoring/stage1Checks.js";
import type { Grader } from "../evalCase.js";

/**
 * Every Change the real Tailor kept passes the stage-1 rules.
 * It re-runs `stage1Checks` on the stored kept Changes (against the case's CV, as a first round) rather than trusting that validation ran:
 * a stored output that holds a Change with a dropped number, a protected target or a wrong Evidence ID fails here, whatever produced it.
 * A Change the page-fit check dropped is not in `kept`, so it does not matter here. Critiques name Change IDs only.
 */
export const keptPassStage1Grader: Grader = (evalCase, output) => {
  if (evalCase.expectations.keptPassStage1 !== true) return { pass: true, critique: "no stage-1 expectation" };
  if (output.tailored === undefined) return { pass: false, critique: "the Tailor's Changes were not validated" };
  const { rejected } = stage1Checks(evalCase.cv, evalCase.cv, output.tailored.kept, [], { coverage: output.coverage });
  if (rejected.length === 0) return { pass: true, critique: `${output.tailored.kept.length} kept Change(s), all within the stage-1 rules` };
  return { pass: false, critique: rejected.map((r) => `${r.change.id}: kept but fails a stage-1 rule`).join("; ") };
};
