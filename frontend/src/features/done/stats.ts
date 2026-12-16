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

function calendarDay(date: Date, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "numeric", day: "numeric", timeZone }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"));
}

/** Whole calendar days from today to `iso` in the given time zone (browser's by default), never below 0. */
export function daysUntil(iso: string, now: Date = new Date(), timeZone?: string): number {
  const diff = Math.round((calendarDay(new Date(iso), timeZone) - calendarDay(now, timeZone)) / 86_400_000);
  return Math.max(0, diff);
}

/** "Deleted automatically in 7 days (23 Dec 2026)", "in 1 day (...)" or "today (...)". */
export function expiryLine(iso: string, now: Date = new Date(), locale?: string, timeZone?: string): string {
  const days = daysUntil(iso, now, timeZone);
  const when = days === 0 ? "today" : `in ${days} ${days === 1 ? "day" : "days"}`;
  return `Deleted automatically ${when} (${formatExpiry(iso, locale, timeZone)})`;
}

const RANK ={ unmet: 0, partially_met: 1, met: 2 } as const;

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
