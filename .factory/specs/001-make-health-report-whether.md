# Spec: /health reports database reachability

## Goal
`GET /health` tells whether the backend can reach its database. Today it answers `{"status":"ok"}` even when the database is down, so anyone watching it is misled. It should answer 200 when a database round trip succeeds and 503 when it fails or does not answer in time, and tests should cover it.

## Acceptance criteria
- [ ] AC1: With the database reachable, `GET /health` on the running server answers 200 with exactly `{"status":"ok","database":"up"}`.
- [ ] AC2: When the database query fails, `GET /health` answers 503 with exactly `{"status":"error","database":"down"}`. The body carries no error message, host name or connection string.
- [ ] AC3: When the database query neither succeeds nor fails (it hangs), `GET /health` still answers, within about 2 seconds, with the same 503 body as AC2.
- [ ] AC4: Once the database is reachable again, the next `GET /health` answers 200 as in AC1, without a server restart.
- [ ] AC5: `GET /health` needs no session cookie or claim token.

## Approach
Follow the layer layout in `CLAUDE.md`, one `health.ts` per layer:

- `backend/src/stores/health.ts`: a `HealthStore` that takes the Prisma client and runs one cheap round trip (`SELECT 1`).
- `backend/src/services/health.ts`: a `HealthService` that takes the store and reports up or down. It turns a rejection or a timeout (about 2 seconds) into "down" and never throws. It clears its timer when the query answers first. The timeout is a constructor argument with that default, so a test can use a short one. It logs the cause of a failure on the server.
- `backend/src/controllers/health.ts`: maps up to 200 and down to 503, with the bodies above. Do not send the 503 through `ApiError` or the error handler, which would change the body shape.
- `backend/src/routes/health.ts`: the router, with no logic. `routes/index.ts` wires store -> service -> controller -> router and mounts it at `/health`.
- `backend/src/app.ts`: remove the inline `/health` handler. `createApp` receives the health dependency the same way it receives `auth`, as an optional trailing argument, so the existing callers and test fakes do not change.
- `backend/src/index.ts`: pass the `HealthStore`, built from the existing `prisma`. If this is left out, the server has no `/health` at all, so check AC1 on the running server.

Tests, in a new `backend/test/routes/health.test.ts` (`supertest`, `createApp` set up as in `runs.test.ts`, `@/` imports):

- reachable: a real `HealthStore` on the test database answers 200 (AC1, AC5);
- failing: a stubbed store that rejects answers 503, and the body does not include the rejection message (AC2);
- hanging: a stubbed store that never resolves answers 503 (AC3);
- recovery: a stubbed store that rejects once and then resolves answers 503, then 200 (AC4).

Run `pnpm typecheck` and `pnpm --filter backend test` (needs `docker compose up -d postgres`). Run `scripts/flake-check.sh` on the new test file.

## Out of scope
- Other routes.
- Auth or rate limiting on `/health`.
- Separate readiness and liveness endpoints.
- Docker and CI health checks (`.github/workflows/ci.yml` uses `pg_isready`, not this endpoint).
- Checking anything besides the database (the LLM, tracing, the checkpointer's own pool).
- Changing Prisma or connection pool settings in `utils/db.ts`.

## Risks
- A monitor that reads `/health` now gets 503 during a database outage, and the body has a new `database` field. Both are intended.
- A timed-out query is not cancelled and may keep a pool connection busy. Frequent probes against a hung database can queue more queries. Keep the check to a single cheap query and add no retries.
- The server needs the database to start (`checkpointer.setup()`), so "down" can only be seen if the database goes away after startup. The stubbed tests cover this. Do not stop the shared Postgres container to try it by hand, because other worktrees use it.
- `/health` must stay reachable without an Account, and the Better Auth mount must stay ahead of any body parsing in `app.ts`.
- Only `stores/` may touch the Prisma client here; keep the query out of `app.ts`, the controller and the service.
