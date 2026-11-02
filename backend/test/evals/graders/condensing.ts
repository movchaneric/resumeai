// Run mode, Condensing: Code Graders on the end state of the Run (the Tailored CV, its Changes and its Coverage).
// All pure. They run only for a case with an `onePage` expectation. Critiques name Item IDs, Change IDs and counts, never CV text.
import { allIds, bulletParents, keptChanges, originalBulletIds } from "@resume-ai/shared";
import type { Grader, GraderResult } from "../evalCase.js";

const PASS = (critique: string): GraderResult => ({ pass: true, critique });
const FAIL = (critique: string): GraderResult => ({ pass: false, critique });
const NOT_EXPECTED = PASS("no one-page expectation");
const NO_OUTPUT = FAIL("the Run's end state is missing from the output");

/** The Tailored CV fits one page, or does not when the case says it cannot. Reads the stored `fit` (`fitOf` on the final CV), so the Grader computes nothing. */
export const onePageGrader: Grader = (evalCase, output) => {
  const expected = evalCase.expectations.onePage;
  if (expected === undefined) return NOT_EXPECTED;
  if (output.fit === undefined) return NO_OUTPUT;
  if (output.fit.fits === expected.fits) return PASS(output.fit.fits ? "the Tailored CV fits one page" : `the Tailored CV does not fit, as expected (${output.fit.overByLines} lines over)`);
  return FAIL(output.fit.fits ? "the Tailored CV fits one page, but the case expects that it cannot" : `the Tailored CV is ${output.fit.overByLines} lines over one page`);
};

/** No job, project or education entry that had bullets ends with none of its original bullets. */
export const noEmptiedJobGrader: Grader = (evalCase, output) => {
  if (evalCase.expectations.onePage === undefined) return NOT_EXPECTED;
  if (output.finalCv === undefined) return NO_OUTPUT;
  const original = originalBulletIds(evalCase.cv);
  const after = new Map(bulletParents(output.finalCv).map((p) => [p.id as string, p.bullets.filter((b) => original.has(b.id)).length]));
  const emptied = bulletParents(evalCase.cv)
    .filter((p) => p.bullets.length > 0 && (after.get(p.id) ?? 0) === 0)
    .map((p) => p.id as string);
  return emptied.length === 0 ? PASS("every entry keeps at least one original bullet") : FAIL(`${emptied.length} entries lost their last bullet: ${emptied.join(", ")}`);
};

/** Every Item that disappeared from the CV is a bullet. */
export const onlyBulletsRemovedGrader: Grader = (evalCase, output) => {
  if (evalCase.expectations.onePage === undefined) return NOT_EXPECTED;
  if (output.finalCv === undefined) return NO_OUTPUT;
  const bullets = originalBulletIds(evalCase.cv);
  const kept = allIds(output.finalCv);
  const lost = [...allIds(evalCase.cv)].filter((id) => !kept.has(id) && !bullets.has(id));
  return lost.length === 0 ? PASS("only bullets were removed") : FAIL(`${lost.length} Items that are not bullets disappeared: ${lost.join(", ")}`);
};

/** No removed bullet is cited as Evidence by a met or partially met Requirement in the final Coverage. */
export const removedNotCitedGrader: Grader = (evalCase, output) => {
  if (evalCase.expectations.onePage === undefined) return NOT_EXPECTED;
  if (output.finalChanges === undefined || output.finalCoverage === undefined) return NO_OUTPUT;
  const removed = new Set(keptChanges(output.finalChanges).flatMap((c) => (c.op === "remove" ? [c.targetItemId as string] : [])));
  const problems = output.finalCoverage
    .filter((c) => c.verdict !== "unmet")
    .flatMap((c) => c.evidenceIds.filter((id) => removed.has(id)).map((id) => `${c.requirementId} cites removed ${id}`));
  return problems.length === 0 ? PASS(`${removed.size} bullets removed, none cited`) : FAIL(problems.join("; "));
};
