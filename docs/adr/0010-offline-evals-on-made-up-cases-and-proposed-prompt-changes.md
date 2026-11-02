# Evals run offline on made-up cases, and prompt changes are only proposed

Slice 9 adds evals for the Run pipeline, after #90 showed a Run asking Questions the CV already answered. The research (`docs/slices/09-evals/notes-eval-research.md`) found two common setups that don't fit here: graders on production traces, and a loop that rewrites its own prompts.

**Decision.**
- **Evals run offline, on made-up Eval Cases only.** Every CV and Job Description in the Eval Set is written for the eval, with invented people and companies. The owner's real CV may inspire a case, but the text is written from scratch. No Grader ever sees a real user's CV. That would need trace content, which ADR 0006 refuses in production.
- **The Eval Set lives in the repo** and is its only source of truth. Any tool that shows results (Phoenix, later) gets a copy uploaded from those files.
- **A run of the Eval Set is started by hand.** It calls real models, so CI never runs it: CI tests the Graders only, on stored outputs. A change to a prompt, a Coverage rule or a model setting quotes the Eval Report from before and after in its PR.
- **"Improving" a prompt means proposing a change, which the owner merges.** A proposal (from the owner or a Claude Code session) must pass every Regression Case and Holdout Case. Nothing changes a prompt on its own, in production or anywhere else.
- **The Judge's own judgements are outside any proposal procedure.** Only the Tailor and Condensing prompts may be changed by a proposal. The Coverage and claim-check prompts change only when the owner starts the change. A change that makes them more lenient raises every score while making the product worse (the inflated score from slice 3), and the Eval Set is too small to always catch that.

**Consequences.**
- Failures seen in real Runs reach the Eval Set only by the owner rewriting them as a made-up Eval Case.
- Code-only signals on real Runs (counts that need no CV text, such as claim-check rejections) are left for after deployment. They must stay code only, unless this ADR and ADR 0006 are revisited.
- A Model Grader can't be trusted until it agrees with the owner's labels. Slice 9 ships Code Graders only.

**Considered options.**
- **Online graders on sampled production Runs:** rejected. They need CV text in traces (ADR 0006), and nothing is deployed yet.
- **Arize Prompt Learning, or DSPy/GEPA through Ax, to optimise prompts automatically:** rejected for now. They need 30 to 300 labelled examples, overfit without a held-out set, and Ax would mean rewriting the chains away from `LlmClient`.
- **A nightly or label-triggered paid CI job:** deferred. Prompt changes are rare, so a nightly job would mostly re-run unchanged code. Revisit if Eval Reports start being forgotten.
