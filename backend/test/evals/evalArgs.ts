// Arguments of `pnpm --filter backend eval`, and the cost and call caps. Pure.
import type { Usage } from "./evalCase.js";

export const EVAL_DEFAULTS = { trials: 3, maxCost: 5, maxCalls: 200, parallel: 2, rpm: 12 };

export type EvalArgs =
  | { ok: true; tag?: "regression" | "capability"; caseId?: string; trials: number; maxCost: number; maxCalls: number; parallel: number; rpm: number; out?: string; help: boolean }
  | { ok: false };

const positiveInt = (value: string | undefined): number | undefined => (value !== undefined && /^[0-9]+$/.test(value) && Number(value) >= 1 ? Number(value) : undefined);
const nonNegativeNumber = (value: string | undefined): number | undefined =>
  value !== undefined && /^[0-9]+(\.[0-9]+)?$/.test(value) ? Number(value) : undefined;

/** `[--tag regression|capability] [--case <id>] [--trials N] [--max-cost <usd>] [--max-calls N] [--parallel K] [--rpm N] [--out <file>] [--help]`. */
export function parseEvalArgs(args: string[]): EvalArgs {
  const opts = { ...EVAL_DEFAULTS };
  let tag: "regression" | "capability" | undefined;
  let caseId: string | undefined;
  let out: string | undefined;
  let help = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--help" || arg === "-h") help = true;
    else if (arg === "--tag") {
      const value = args[++i];
      if (value !== "regression" && value !== "capability") return { ok: false };
      tag = value;
    } else if (arg === "--case" || arg === "--out") {
      const value = args[++i];
      if (!value || value.startsWith("--")) return { ok: false };
      if (arg === "--case") caseId = value;
      else out = value;
    } else if (arg === "--trials" || arg === "--max-calls" || arg === "--parallel" || arg === "--rpm") {
      const n = positiveInt(args[++i]);
      if (n === undefined) return { ok: false };
      if (arg === "--trials") opts.trials = n;
      else if (arg === "--max-calls") opts.maxCalls = n;
      else if (arg === "--rpm") opts.rpm = n;
      else opts.parallel = n;
    } else if (arg === "--max-cost") {
      const n = nonNegativeNumber(args[++i]);
      if (n === undefined) return { ok: false };
      opts.maxCost = n;
    } else return { ok: false };
  }
  return { ok: true, ...opts, ...(tag ? { tag } : {}), ...(caseId ? { caseId } : {}), ...(out ? { out } : {}), help };
}

/** Why the run must not start, or null when the estimate is within both caps. */
export function capRefusal(estimate: Usage, estimatedCostUsd: number, caps: { maxCalls: number; maxCost: number }): string | null {
  const reasons: string[] = [];
  if (estimate.calls > caps.maxCalls) reasons.push(`estimated ${estimate.calls} calls is above --max-calls ${caps.maxCalls}`);
  if (estimatedCostUsd > caps.maxCost) reasons.push(`estimated cost $${estimatedCostUsd.toFixed(4)} is above --max-cost ${caps.maxCost}`);
  return reasons.length === 0 ? null : `Refusing to start: ${reasons.join("; ")}.`;
}

/** The cases a run covers: by tag, by ID, or all of them. */
export function selectCases<T extends { id: string; tags: string[]; mode: string }>(cases: T[], args: { tag?: string; caseId?: string }): T[] {
  return cases.filter((c) => (args.tag === undefined || c.tags.includes(args.tag)) && (args.caseId === undefined || c.id === args.caseId));
}
