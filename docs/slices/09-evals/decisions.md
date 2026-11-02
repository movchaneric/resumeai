# Slice 9: evals for the Run pipeline, decisions

Spec: not yet created (link the `Slice 09: Evals` issue here once it exists).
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
