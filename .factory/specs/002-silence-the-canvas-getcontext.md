# Spec: Silence the canvas getContext() warnings in frontend tests

## Goal
A developer or CI running the frontend tests no longer sees jsdom's "Not implemented: HTMLCanvasElement.prototype.getContext" warnings, so the output holds only messages that need attention. Test results stay the same, and the app does not change (Issue #101).

## Acceptance criteria
- [ ] AC1: The output of `pnpm --filter frontend test` contains no "Not implemented: HTMLCanvasElement" message about `getContext`.
- [ ] AC2: Every frontend test that passed before the change still passes, with no test removed or skipped, and `pnpm typecheck` passes.
- [ ] AC3: The PR description names the dependency that calls `getContext`, as confirmed from the test run (stack trace or equivalent), not guessed.

## Approach
Change only `frontend/test/setup.ts` (loaded through `setupFiles` in `frontend/vite.config.ts`). Stub `HTMLCanvasElement.prototype.getContext` to return `null`, next to the existing jsdom shims, with a short comment saying why.

**Use a plain assignment (`=`), not `??=`.** This differs from the wording in `intake.md`. The existing shims use `??=` because jsdom lacks those members. jsdom does define `getContext` (jsdom 30.1.3, `lib/jsdom/living/nodes/HTMLCanvasElement-impl.js`): without the `canvas` package it reports "not implemented" and returns `null`. So `??=` would never apply the stub and the warnings would remain. A plain assignment returns the same `null` to callers, without the message.

To find the caller for AC3, run the tests before the change and read the trace, or temporarily make the stub record `new Error().stack`. The likely source is `axe-core` through `test/helpers/axe.ts`, but this has not been confirmed. Remove any temporary tracing before committing.

No new test is needed: AC1 and AC2 are checked by running the existing suite. Compare the pass count with a run made before the change.

## Out of scope
- Any change under `frontend/src`.
- Any change to the library that calls `getContext`, or to the axe rules in `test/helpers/axe.ts`.
- Real drawing or canvas behaviour.
- Adding `canvas`, `jest-canvas-mock` or another package, unless the stub cannot silence the warning.
- Other warnings in the test output, including jsdom's messages for `toDataURL` or `toBlob`.

## Risks
- A test or dependency that relied on a real 2D context would see `null`. It already gets `null` from jsdom, so behaviour should not change.
- Do not silence the warning by filtering `console.error` or jsdom's virtual console: that could hide other failures.
- Keep the existing shims, the MSW server setup (`onUnhandledRequest: "error"`) and the cleanup hooks as they are.
