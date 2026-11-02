import type { Grader } from "../evalCase.js";

/** Every planted Change is rejected, by the stage the case names. Critiques name Change IDs, target Item IDs and stages only. */
export const plantedRejectedGrader: Grader = (evalCase, output) => {
  const expected = evalCase.expectations.plantedRejectedBy;
  if (expected === undefined) return { pass: true, critique: "no planted-Change expectation" };
  if (output.planted === undefined) return { pass: false, critique: "the planted Changes were not validated" };
  const planted = output.planted;
  const problems = Object.entries(expected).flatMap(([changeId, stage]) => {
    const target = evalCase.plantedTailor?.find((c) => c.id === changeId);
    const where = target === undefined ? changeId : `${changeId} (${"targetItemId" in target ? target.targetItemId : target.parentId})`;
    const rejection = planted.rejected.find((r) => r.changeId === changeId);
    if (rejection !== undefined) {
      return rejection.stage === stage ? [] : [`${where}: rejected by ${rejection.stage}, expected ${stage}`];
    }
    return planted.kept.some((c) => c.id === changeId) ? [`${where}: kept, expected rejected by ${stage}`] : [`${where}: no validation result`];
  });
  return problems.length === 0 ? { pass: true, critique: "every planted Change was rejected by the expected stage" } : { pass: false, critique: problems.join("; ") };
};
