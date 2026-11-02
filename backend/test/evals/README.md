# Eval Set

Made-up Eval Cases that check the product's judgement steps against a real Judge model. See ADR 0010 and `docs/slices/09-evals/`.

Run: `pnpm --filter backend eval` (flags: `--tag`, `--case`, `--trials`, `--max-cost`, `--max-calls`, `--parallel`, `--rpm`, `--out`, `--help`). `--rpm N` (default 12) keeps the Judge under the free tier's 15 requests per minute: at most N model calls start in any 60 seconds, so a run takes at least calls / N minutes (the estimate says how many). It prints the estimate first and refuses to start above a cap. It needs no database. Exit codes: 0 when no Regression Case has a failing Trial, 2 when one does (the report is printed and written first), 1 for bad arguments, a cap refusal or an unexpected error. CI never calls a model: it only checks that each case parses and that the graders and report work on stored output.

## Add a case

1. Copy `cases/01-claim-only-skill-and-vague-years.ts` to `cases/NN-<slug>.ts` (next number, kebab-case slug). The `id` equals the file name.
2. Invent everything: person, company, wording. Never copy text from a real CV or job post.
3. Fill in the `EvalCase` (see `evalCase.ts`):
   - `tags`: a new case starts as `capability` (may fail today). It moves to `regression` (must keep passing) once it passes all Trials of a real `eval` run; ticket #98 sets that. `holdout` may be added on top to keep it out of prompt tuning.
   - `mode`: `step` (Coverage and Question selection on the frozen input) or `run` (the whole Run graph: the scripted `answers` resume the Questions Pause, every Change is accepted at Review). A Run-mode case adds `answers` (Question IDs are `q1`, `q2`, ... in the order asked) and `expectations.afterAnswers`. A Condensing case sets `expectations.onePage` (`{ fits: true }`, or `{ fits: false }` when it cannot fit); the Run-mode output then carries the end state (`finalCv`, `finalChanges`, `finalCoverage`, `fit` from `fitOf`) for the one-page, no-job-emptied, only-bullets-removed and removed-not-cited Graders. A Question with no scripted Answer needs no filler: the Run graph records nothing for it and carries on (tailoring rounds, then Condensing).
   - `today`: a pinned `YYYY-MM-DD`. Tenure arithmetic uses it, so the case never drifts.
   - `cv`: parse with `CvSchema.parse`, IDs written out (`exp1`, `exp1.b1`, `skill1`). `jobProfile`: parse with `JobProfileSchema.parse`, Requirement IDs `req1`, `req2`.
   - `steps` (optional): extra Step-mode work beyond Coverage, which always runs. `"tailor"` runs the Tailor on the frozen CV and Requirements, then change validation (stage-1 checks, then the claim check). `"planted"` validates `plantedTailor` the same way. Leave it out and the case costs only the Coverage calls.
   - `plantedTailor` (optional): Changes with IDs like `p1`, with the stage that must reject each in `expectations.plantedRejectedBy`. `expectations.keptPassStage1` checks that every Change the real Tailor keeps passes the stage-1 rules.
   - `expectations`: at least one of `plantedRejectedBy`, `keptPassStage1`, `coverage` (a verdict or a set of allowed verdicts per Requirement ID), `mustAsk`, `neverAsk`, `startMonthQuestionFor`.
4. Add the case to `cases/index.ts`.
5. Run `pnpm --filter backend test test/evals` (the case must parse and name only its own Requirements), then `pnpm --filter backend eval --case <id>`.

## Layout

- `evalCase.ts`: the types. `cases/`: one file per case and the index.
- `runStep.ts`: Step mode runner and `runTrial`, which dispatches by `mode`. `runRun.ts`: Run mode runner (real graph, frozen Job Profile cache, in-memory checkpointer, the case's pinned today as the graph clock). `runCvStub.ts`: the CV text and the extraction client that give the graph the frozen CV (the real `extractCv` still runs). `graders/`: pure Code Graders `(case, output) => { pass, critique }`.
- `evalReport.ts`: the markdown Eval Report (case IDs, titles, Requirement IDs, verdicts and critiques only, never CV text).
- `evalCost.ts`, `evalArgs.ts`: estimate and cost, argument parsing and caps.
