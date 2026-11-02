import { describe, expect, it } from "vitest";
import { CvSchema, JobProfileSchema } from "@resume-ai/shared";
import { EVAL_CASES } from "./cases/index.js";

describe.each(EVAL_CASES.map((c) => [c.id, c] as const))("Eval Case %s", (_id, c) => {
  it("parses against the shared schemas", () => {
    expect(CvSchema.safeParse(c.cv).success).toBe(true);
    expect(JobProfileSchema.safeParse(c.jobProfile).success).toBe(true);
  });
  it("has a pinned today", () => {
    expect(c.today).toMatch(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
    expect(Number.isNaN(new Date(`${c.today}T00:00:00Z`).getTime())).toBe(false);
  });
  it("has exactly one of regression and capability, and a mode", () => {
    expect(c.tags.filter((t) => t === "regression" || t === "capability")).toHaveLength(1);
    expect(["step", "run"]).toContain(c.mode);
  });
  it("has at least one expectation, and only names Requirements of its Job Profile", () => {
    const e = c.expectations;
    const named = [...Object.keys(e.coverage ?? {}), ...(e.mustAsk ?? []), ...(e.neverAsk ?? []), ...(e.startMonthQuestionFor ?? []), ...Object.keys(e.afterAnswers?.coverage ?? {})];
    expect(named.length).toBeGreaterThan(0);
    const known = new Set<string>(c.jobProfile.requirements.map((r) => r.id));
    for (const id of named) expect(known.has(id), id).toBe(true);
  });
});

describe("EVAL_CASES", () => {
  it("is non-empty, with unique ids that start with their number", () => {
    expect(EVAL_CASES.length).toBeGreaterThan(0);
    expect(new Set(EVAL_CASES.map((c) => c.id)).size).toBe(EVAL_CASES.length);
    for (const c of EVAL_CASES) expect(c.id).toMatch(/^[0-9]{2}-[a-z0-9-]+$/);
  });
});
