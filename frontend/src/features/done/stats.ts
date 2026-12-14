import type { RequirementCoverageSummary, RunView } from "@resume-ai/shared";

type Completed = Extract<RunView, { status: "completed" }>;

export interface DoneStats {
  rewordingsKept: number;
  bulletsAdded: number;
  mustHavesMet: number;
  mustHaves: number;
}

/** Counted only from the view: Changes the user kept (accepted or revised), and the must-have Requirements the final CV meets. */
export function doneStats(run: Completed): DoneStats {
  const kept = run.changes.filter((c) => c.status === "accepted" || c.status === "revised");
  const mustHaves = run.requirements.filter((r) => r.importance === "must_have");
  return {
    rewordingsKept: kept.filter((c) => c.op === "replace").length,
    bulletsAdded: kept.filter((c) => c.op === "add").length,
    mustHavesMet: mustHaves.filter((r) => r.after.verdict === "met").length,
    mustHaves: mustHaves.length,
  };
}

/** "3 Nov 2026": the medium date of `expiresAt`. Locale and time zone default to the browser's. */
export function formatExpiry(iso: string, locale?: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone }).format(new Date(iso));
}

const RANK = { unmet: 0, partially_met: 1, met: 2 } as const;

/** Stable sort by the verdict after tailoring: unmet, partially met, met. Ties keep the order of `reqs`. */
function gapFirst(reqs: RequirementCoverageSummary[]): RequirementCoverageSummary[] {
  return reqs
    .map((r, i) => ({ r, i }))
    .sort((a, b) => RANK[a.r.after.verdict] - RANK[b.r.after.verdict] || a.i - b.i)
    .map((x) => x.r);
}

/** The must-haves that are not met, unmet before partially met, ties in the order of `requirements`. */
export function mustHaveGaps(requirements: RequirementCoverageSummary[]): RequirementCoverageSummary[] {
  return gapFirst(requirements.filter((r) => r.importance === "must_have" && r.after.verdict !== "met"));
}

export const GAP_SUMMARY_LIMIT = 5;

/** "3 must-haves not fully met" / "1 must-have not fully met". */
export function gapHeading(count: number): string {
  return `${count} ${count === 1 ? "must-have" : "must-haves"} not fully met`;
}

/** How many gaps the summary leaves out beyond the first five. */
export function hiddenGapCount(count: number): number {
  return Math.max(0, count - GAP_SUMMARY_LIMIT);
}

/** The one line shown when no must-have is unmet. Empty when there are must-have gaps. */
export function noGapLine(requirements: RequirementCoverageSummary[]): string {
  if (mustHaveGaps(requirements).length > 0) return "";
  const niceGaps = requirements.filter((r) => r.importance !== "must_have" && r.after.verdict !== "met").length;
  if (niceGaps === 0) return "Your CV meets every Requirement.";
  const nice = niceGaps === 1 ? "1 nice-to-have is not fully met." : `${niceGaps} nice-to-haves are not fully met.`;
  const hasMustHaves = requirements.some((r) => r.importance === "must_have");
  return hasMustHaves ? `All must-haves met. ${nice}` : nice;
}

export interface RequirementGroup {
  label: "Must-have" | "Nice-to-have";
  items: RequirementCoverageSummary[];
}

/** The full list: Must-have then Nice-to-have, each unmet, partially met, met. An empty group is left out. */
export function requirementGroups(requirements: RequirementCoverageSummary[]): RequirementGroup[] {
  const groups: RequirementGroup[] = [
    { label: "Must-have", items: gapFirst(requirements.filter((r) => r.importance === "must_have")) },
    { label: "Nice-to-have", items: gapFirst(requirements.filter((r) => r.importance !== "must_have")) },
  ];
  return groups.filter((g) => g.items.length > 0);
}
