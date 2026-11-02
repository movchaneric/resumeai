# Proposing a prompt change

How a prompt change is proposed and proved with the Eval Set. ADR 0010 sets the limits; this is the procedure. Nothing here runs on its own: a person (or a Claude Code session they start) follows it, and the owner merges.

## What may be proposed

- **Tailor and Condensing prompts only.**
- **Coverage and claim-check prompts change only when the owner starts the change.** They are the Judge's own judgements, and a more lenient one raises every score while making the product worse. If a proposal needs one of them changed, stop and ask the owner.
- Coverage rules, stage-1 checks and the Match Score are code and rules, not prompts: they change through a normal decision, never through this procedure.

## Steps

1. **Pick the target.** One failing Capability Case (or a small group failing the same Grader), from the latest Eval Report. Read its Grader critiques. Read the case, not real Runs (ADR 0006).
2. **Write down the hypothesis** in the PR: what the prompt gets wrong, and the one change that should fix it.
3. **Make one change.** One prompt, one idea. No rewording beyond it, no model or setting change in the same PR.
4. **Run the Eval Set before and after**, same Judge model and Trial count:
   - `pnpm --filter backend eval --out <before.md>` on the base branch, and again with `--out <after.md>` on the change.
   - Keep `--rpm` and `--max-calls` within the free tier's limits.
5. **Keep it only if all of these hold:**
   - every Regression Case still passes all Trials (exit code 0);
   - every Holdout Case passes, once there are any (they were not looked at in step 1);
   - the target case passes more Trials than before;
   - no other Capability Case passes fewer Trials.
6. **Otherwise discard it.** Write one line about what was tried in the slice's notes, so it isn't tried again blind.
7. **Open the PR** with the hypothesis, the diff and both Eval Reports. The owner reads the diff and merges.

When a Capability Case passes all Trials of a real run after the change, the same PR moves it to Regression (see `backend/test/evals/README.md`).

## Things that look like progress but aren't

- A case passing because its expectation was loosened. Expectations change only when the owner decides the expected behaviour was wrong, in its own PR.
- A rise in passes on 1 Trial out of 3. The set is small and the model is not deterministic: compare passes out of 3 per case, and rerun a borderline result.
- Tuning to a case's wording. Once the set has 10 cases, Holdout Cases exist to catch this.
