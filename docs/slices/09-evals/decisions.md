# Slice 9: evals for the Run pipeline, decisions

Spec: #92.
Research: [`notes-eval-research.md`](./notes-eval-research.md). ADR: [0010](../../adr/0010-offline-evals-on-made-up-cases-and-proposed-prompt-changes.md).

Why: #90. A Run asked about React and Node.js (named in the skills list) and "2+ years" for a role dated "2024 – now". #90 fixed the rules (PR #91); this slice adds evals that catch that class of problem and give later prompt work something to measure against.

## Settled by #90
- Note open question 1 (skills list) and 2 (bare-year tenure): see `../90-questions/decisions.md`.

## Decisions (owner, 2026-11-02)
- **Scope: eval only.** Slice 9 builds the Eval Set, the eval script and the Eval Report. An improver agent (propose, rerun, keep or discard, open a PR) is a later slice, once there are about 20+ cases including Holdout Cases. With 5 to 10 cases it would only tune to those.
- **Words.** "Judge" stays the in-product model (`LLM_JUDGE_MODEL`, `judgeLlm`). Evals use Grader (Code Grader, Model Grader), Eval Case, Eval Set, Trial, Regression, Capability and Holdout Case, Eval Report (`CONTEXT.md`).
- **Labels.** The owner is the only labeller: expected results per case.
- **No Model Grader in slice 9.** Code Graders plus planted traps (for example, a Tailor output that invents "REST" must be rejected by the claim check). The "unsupported claim" Model Grader is a later ticket. It starts once the owner has labelled about 40 kept Changes (pass or fail with a one-line critique, 30 dev and 10 test), with Claude drafting the candidates.
- **Report.** Markdown Eval Report printed by the script, like `stability`. Graders are pure functions `(case, output) -> { pass, critique }`, so they can be wrapped as Phoenix evaluators later. Phoenix experiments are a later ticket.
- **Gate.** By hand. A PR touching the prompts, Coverage rules, Tailor, claim check, Extraction, Condensing or the model settings quotes the before/after Eval Report. The script prints its estimated cost first and stops above `--max-cost` (default $5). Budget about $15 a month. No paid CI job.
- **Real Runs.** No signals on real Runs in slice 9. Code-only signals are a later slice, after deployment (ADR 0010).
- **Prompt proposals.** A procedure doc only, no code. A proposal may touch only the Tailor and Condensing prompts; Coverage and claim-check prompts change only when the owner starts it (ADR 0010).
- **Frozen inputs per stage.** Coverage, Questions, Tailor and Condensing cases start from a stored structured CV and Job Profile, so Requirement IDs stay stable and Extraction noise stays out. Extraction cases go from text to an expected structured CV. A case may carry scripted Answers (tests `rejudge_answers` from #90).
- **Model Grader's model.** Decided in its later ticket. Default there: a different family from the Judge, to avoid self-preference. The Judge is a free Gemini model (through the OpenAI-compatible endpoint), so Claude or OpenAI; one LangChain provider package under `llm/` if it is Claude.
- **Where the Eval Set lives.** `backend/test/evals/cases/<nn>-<slug>.ts`, one `EvalCase` per file, typed with `@resume-ai/shared` so a schema change fails `pnpm typecheck`. Graders in `backend/test/evals/graders/`, unit-tested in CI on stored outputs. Script `pnpm --filter backend eval [--tag regression|capability] [--case <id>] [--trials 3] [--max-cost 5] [--out file]`, with the report in a pure `evalReport.ts` (like `stability.ts` and `stabilityReport.ts`). A README beside the cases. Case files are code, so a Sonnet agent writes them and the owner checks the expectations.
- **Steps graded in slice 9.** Coverage; Questions, with scripted Answers and the re-judge; the claim check on planted traps; stage-1 rules on real Tailor output; Condensing fit. Extraction stays out (`pnpm --filter backend extract` and `extractCheck` cover it).
- **Two modes.** Step mode calls the chains directly (most cases). Run mode drives the real graph from the frozen CV and Job Profile, with extraction stubbed, scripted Answers and every Change accepted at Review, so wiring bugs like the one in #90 show up.
- **First cases** (all made up): 1 skills list and tenure (#90: no Question for the skills-list skill, a start-month Question for "2024 – now" against "2+ years"); 2 shown in use (met, never asked); 3 Soft Skill (met or unmet, never partially met); 4 planted invented claim (claim check rejects it); 5 long CV (Condensing fits one page); 6 the Answer loop (an Answer giving the start month makes the duration met and raises the Match Score). Cases 6 and 5 use Run mode.
- **Tags.** A case passing all Trials on its first run is a Regression Case, otherwise a Capability Case. Holdout Cases start when the set reaches 10 (1 in 5).
- **Strictness.** 3 Trials; a Regression Case passes only if all 3 pass. One that fails on unchanged code moves to Capability with an issue naming it, never loosened. Capability Cases report passes out of 3.
- **From a real failure to a case.** The owner opens an issue describing the pattern, with no CV text. A Sonnet agent drafts a made-up case that reproduces it, the owner confirms the expectations, and it lands as a failing Capability Case before the fix. The fix PR makes it pass and moves it to Regression. Written in the cases README.
- **Pinned today.** Each Eval Case pins its own today, passed to the runner, because tenure is computed as of today (#90) and a "2024 – now" case would otherwise change verdict over time.
- **Seams.** The Judge as `LlmClient` (CI drives both modes with the fake client), Graders as pure functions, and the Eval Report as a pure renderer. No `src/` interface change is expected beyond threading today through Run mode if needed.
- **Free Gemini Judge (owner, 2026-11-02).** The models in use are free Gemini ones, so a dollar cap protects nothing. The script also estimates model calls and stops above `--max-calls`; a model without a known price counts as $0, noted in the report. Parallelism defaults low for the free tier's rate limits. Cost figures in the research note (gpt-4.1) don't apply.
- **Tickets** (under #92): #93 tracer bullet (case 1, Step mode, Graders, report, script); #94 cases 2 and 3; #95 claim-check trap and stage-1; #96 Run mode and the Answer loop; #97 Condensing case; #98 first real Eval Report, tags and process docs (run by the owner). #94, #95 and #96 wait on #93; #97 on #96; #98 on #94, #95 and #97.
- **`--rpm` (owner, 2026-11-02).** The free tier allows 15 requests per minute on the Judge model (500 a day), and the product client retries only after 1 s and 4 s. The eval script throttles the Judge to `--rpm` calls per minute (default 12) and retries after 15, 30 and 60 s. Test code only.

## First real Eval Report (owner, 2026-11-02)
- Judge `gemini-3.5-flash-lite`, 3 Trials, 109 calls, no Trial errors.
- Cases 01 to 06 passed 3/3 and became Regression Cases.
- Case 07 (long CV, Condensing) passed 0/3: `one-page` failed with the Tailored CV 5 to 11 lines over one page. The fake-model test shows the rules allow enough removals to fit, so the real Condensing steps remove too few. It stays a Capability Case.
- Prompt proposals follow [`prompt-proposals.md`](./prompt-proposals.md); the Eval Report rule is in `CLAUDE.md` (Workflow).
