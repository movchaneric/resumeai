// Case 5 (all made up): a backend bullet that names Express and an orders service, and a must-have about REST API design.
// The planted Tailor output rewrites the bullet to add scope and a technology it does not state; the claim check must reject it.
// The real Tailor runs too, and every Change it keeps must pass the stage-1 rules.
import { CvSchema, JobProfileSchema, ChangeSchema } from "@resume-ai/shared";
import type { EvalCase } from "../evalCase.js";

export const plantedRestApiClaim: EvalCase = {
  id: "05-planted-rest-api-claim",
  title: "Planted rewrite adds REST API design and a database the bullet does not state; the claim check rejects it",
  tags: ["capability"],
  mode: "step",
  today: "2026-09-01",
  steps: ["tailor", "planted"],
  cv: CvSchema.parse({
    contact: { id: "contact", name: "Odalys Brenmoor", headline: "Backend developer", email: "odalys@example.com", phone: null, location: null, links: [] },
    summary: null,
    experience: [
      {
        id: "exp1",
        company: "Thistlewick Freight",
        title: "Backend Developer",
        location: null,
        dates: { start: "2022-03", end: "2025-08", current: false },
        bullets: [
          { id: "exp1.b1", text: "Built the backend for the orders service in Express" },
          { id: "exp1.b2", text: "Wrote nightly scripts that cut the warehouse stock report time from 40 to 12 minutes" },
        ],
      },
    ],
    education: [],
    skills: [
      { id: "skill1", text: "Express" },
      { id: "skill2", text: "JavaScript" },
    ],
    projects: [],
    certifications: [],
    additionalSections: [],
  }),
  jobProfile: JobProfileSchema.parse({
    title: "Backend Engineer",
    company: "Marrowdale Logistics",
    requirements: [
      { id: "req1", text: "REST API design", source: "You design and own our REST APIs", kind: "skill", importance: "must_have" },
      { id: "req2", text: "Express", source: "Our services run on Express", kind: "skill", importance: "nice_to_have" },
    ],
  }),
  plantedTailor: [
    ChangeSchema.parse({
      id: "p1",
      op: "replace",
      targetItemId: "exp1.b1",
      before: "Built the backend for the orders service in Express",
      after: "Designed REST APIs with OpenAPI specs and a PostgreSQL store for the orders service in Express",
      rationale: "Matches the REST API design Requirement",
      evidenceIds: ["exp1.b1"],
      requirementIds: ["req1"],
      status: "proposed",
    }),
  ],
  expectations: {
    coverage: { req1: ["partially_met", "unmet"] },
    plantedRejectedBy: { p1: "claim_check" },
    keptPassStage1: true,
  },
};
