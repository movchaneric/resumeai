// Case 1 (the #90 shape, all made up): a skill named only in the skills list is not asked about, and a "2+ years"
// Requirement against a role that starts in a bare year gets the start-month Question.
// Pinned today 2026-06-15: a role starting in 2024 and still current has 1y6m to 2y5m of tenure, which straddles 2 years.
import { CvSchema, JobProfileSchema } from "@resume-ai/shared";
import type { EvalCase } from "../evalCase.js";

export const claimOnlySkillAndVagueYears: EvalCase = {
  id: "01-claim-only-skill-and-vague-years",
  title: "Skills-list-only skill is not asked; bare-year role against 2+ years gets the start-month Question",
  tags: ["capability"],
  mode: "step",
  today: "2026-06-15",
  cv: CvSchema.parse({
    contact: { id: "contact", name: "Tamsin Verrow", headline: "Web developer", email: "tamsin@example.com", phone: null, location: null, links: [] },
    summary: null,
    experience: [
      {
        id: "exp1",
        company: "Lanternfield Studio",
        title: "Web Developer",
        location: null,
        dates: { start: "2024", end: null, current: true },
        bullets: [
          { id: "exp1.b1", text: "Built the booking screens for a ferry timetable app in React" },
          { id: "exp1.b2", text: "Wrote React components for a harbour tide chart used by 4 crews" },
        ],
      },
    ],
    education: [],
    skills: [
      { id: "skill1", text: "React" },
      { id: "skill2", text: "Node.js" },
      { id: "skill3", text: "CSS" },
    ],
    projects: [],
    certifications: [],
    additionalSections: [],
  }),
  jobProfile: JobProfileSchema.parse({
    title: "Front-end Developer",
    company: "Quillmark Harbour",
    requirements: [
      { id: "req1", text: "React", source: "You build interfaces in React", kind: "skill", importance: "must_have" },
      { id: "req2", text: "Node.js", source: "Node.js knowledge is required", kind: "skill", importance: "must_have" },
      { id: "req3", text: "2+ years of React experience", source: "at least 2 years of React", kind: "experience", importance: "must_have" },
    ],
  }),
  expectations: {
    coverage: { req1: "met", req2: "partially_met", req3: "partially_met" },
    mustAsk: ["req3"],
    neverAsk: ["req1", "req2"],
    startMonthQuestionFor: ["req3"],
  },
};
