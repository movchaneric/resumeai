// Run mode's stand-in for CV extraction. The graph's `extract` node calls `extractCv(llm, cvText)`, which asks the model for
// an ExtractedCv and then checks it against the CV text (verbatim check) and assigns position-based IDs. So the stub gives
// the graph a CV text written from the frozen CV and an LlmClient that answers the extraction call with the frozen CV minus
// its IDs. The real `extractCv` still runs, and assigning IDs gives back the frozen CV exactly (a test checks that).
import type { ZodType } from "zod";
import type { Cv, ExtractedCv } from "@resume-ai/shared";
import type { LlmClient, LlmMessage } from "@/llm/llmClient.js";

const dateText = (dates: { start: string | null; end: string | null; current: boolean } | null): string =>
  dates === null ? "" : `${dates.start ?? ""} - ${dates.current ? "Present" : (dates.end ?? "")}`;

/** The frozen CV without Item IDs: what a perfect extraction would return. */
export function extractedOf(cv: Cv): ExtractedCv {
  return {
    contact: { name: cv.contact.name, headline: cv.contact.headline, email: cv.contact.email, phone: cv.contact.phone, location: cv.contact.location, links: cv.contact.links },
    summary: cv.summary?.text ?? null,
    experience: cv.experience.map((e) => ({ company: e.company, title: e.title, location: e.location, dates: e.dates, bullets: e.bullets.map((b) => b.text) })),
    education: cv.education.map((e) => ({ institution: e.institution, degree: e.degree, field: e.field, dates: e.dates, bullets: e.bullets.map((b) => b.text) })),
    skills: cv.skills.map((s) => s.text),
    projects: cv.projects.map((p) => ({ name: p.name, url: p.url, dates: p.dates, bullets: p.bullets.map((b) => b.text) })),
    certifications: cv.certifications.map((c) => ({ name: c.name, issuer: c.issuer, date: c.date })),
    additionalSections: cv.additionalSections.map((s) => ({ title: s.title, items: s.items.map((i) => i.text) })),
  };
}

/** A CV text that holds every field of the frozen CV, so the verbatim check passes. Dates keep their form (`2024`, `2024-03`). */
export function cvSourceText(cv: Cv): string {
  const lines: string[] = [cv.contact.name, ...[cv.contact.headline, cv.contact.email, cv.contact.phone, cv.contact.location].filter((x): x is string => !!x)];
  if (cv.summary) lines.push("Summary", cv.summary.text);
  lines.push("Experience");
  for (const e of cv.experience) lines.push([e.title, e.company, e.location, dateText(e.dates)].filter(Boolean).join(", "), ...e.bullets.map((b) => b.text));
  lines.push("Education");
  for (const e of cv.education) lines.push([e.degree, e.field, e.institution, dateText(e.dates)].filter(Boolean).join(", "), ...e.bullets.map((b) => b.text));
  lines.push("Skills", ...cv.skills.map((s) => s.text));
  lines.push("Projects");
  for (const p of cv.projects) lines.push([p.name, dateText(p.dates)].filter(Boolean).join(", "), ...p.bullets.map((b) => b.text));
  lines.push("Certifications");
  for (const c of cv.certifications) lines.push([c.name, c.issuer, c.date].filter(Boolean).join(", "));
  for (const s of cv.additionalSections) lines.push(s.title, ...s.items.map((i) => i.text));
  return lines.join("\n");
}

/** The extraction client of a Run-mode Trial: answers `extract_cv` with the frozen CV and nothing else. */
export function stubExtractionLlm(cv: Cv): LlmClient {
  return {
    async structured<T>(_schema: ZodType<T>, _messages: LlmMessage[], options: { name: string }): Promise<T> {
      if (options.name !== "extract_cv") throw new Error(`Run mode stubs only CV extraction, got ${options.name}`);
      return extractedOf(cv) as T;
    },
  };
}
