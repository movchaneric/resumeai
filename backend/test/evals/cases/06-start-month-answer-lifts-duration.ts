// Case 6 (the #90 loop, all made up): a role that starts in a bare year straddles a "3+ years" must-have, the start-month Question is
// asked, and an Answer that gives the start month makes the duration met and raises the Match Score.
// Pinned today 2026-09-15: a role starting in 2023 and still current has 2y9m to 3y8m of tenure, which straddles 3 years.
// With the start month March 2023, the tenure is 3y6m.
import { AnswerSchema, CvSchema, JobProfileSchema } from "@resume-ai/shared";
import type { EvalCase } from "../evalCase.js";

export const startMonthAnswerLiftsDuration: EvalCase = {
  id: "06-start-month-answer-lifts-duration",
  title: "Bare-year role against 3+ years: the start-month Answer makes the duration met and the Match Score rises",
  tags: ["capability"],
  mode: "run",
  today: "2026-09-15",
  cv: CvSchema.parse({
    contact: { id: "contact", name: "Odalys Merrick", headline: "Data analyst", email: "odalys@example.com", phone: null, location: null, links: [] },
    summary: null,
    experience: [
      {
        id: "exp1",
        company: "Brightwater Cartography",
        title: "Data Analyst",
        location: null,
        dates: { start: "2023", end: null, current: true },
        bullets: [
          { id: "exp1.b1", text: "Wrote SQL queries that cut the weekly tide-table report from two hours to ten minutes" },
          { id: "exp1.b2", text: "Maintained SQL views for the coastline survey archive used by 6 field teams" },
        ],
      },
    ],
    education: [],
    skills: [
      { id: "skill1", text: "SQL" },
      { id: "skill2", text: "Spreadsheets" },
    ],
    projects: [],
    certifications: [],
    additionalSections: [],
  }),
  jobProfile: JobProfileSchema.parse({
    title: "Reporting Analyst",
    company: "Pelham Lantern Works",
    requirements: [
      { id: "req1", text: "SQL", source: "You write SQL every day", kind: "skill", importance: "must_have" },
      { id: "req2", text: "3+ years of SQL experience", source: "at least 3 years of SQL", kind: "experience", importance: "must_have" },
      { id: "req3", text: "Report writing", source: "You write a monthly report", kind: "skill", importance: "nice_to_have" },
    ],
  }),
  answers: [AnswerSchema.parse({ kind: "has_experience", questionId: "q1", text: "I started at Brightwater Cartography in March 2023 and have written SQL there the whole time." })],
  expectations: {
    coverage: { req1: "met", req2: "partially_met" },
    mustAsk: ["req2"],
    neverAsk: ["req1", "req3"],
    startMonthQuestionFor: ["req2"],
    afterAnswers: { coverage: { req2: "met" }, scoreRises: true },
  },
};
