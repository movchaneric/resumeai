import { Router } from "express";
import type { AccountsService } from "@/auth/accounts.js";
import { AccountController } from "@/controllers/account.js";
import { HealthController } from "@/controllers/health.js";
import { RunsController } from "@/controllers/runs.js";
import { createAccountRouter } from "@/routes/account.js";
import { createHealthRouter } from "@/routes/health.js";
import { createRunsRouter } from "@/routes/runs.js";
import { AccountDeletionService } from "@/services/accounts.js";
import { HealthService } from "@/services/health.js";
import { RunsService, type RunsDeps } from "@/services/runs.js";
import type { HealthStore } from "@/stores/health.js";
import type { OpenStreams } from "@/utils/openStreams.js";

/** Takes the built service (store -> service is wired by the caller), wires controller -> router and mounts each feature's routes. `accounts` and `health` are absent in a test that does not set them up. */
export function createRouter(deps: RunsDeps, service: RunsService, streams: OpenStreams, accounts?: AccountsService, health?: Pick<HealthStore, "ping">): Router {
  const runs = new RunsController(service, deps.config.sseHeartbeatMs, streams);

  const router = Router();
  if (health) router.use("/health", createHealthRouter(new HealthController(new HealthService(health))));
  router.use("/runs", createRunsRouter(runs, deps.config, accounts));
  if (accounts) router.use("/account", createAccountRouter(new AccountController(new AccountDeletionService({ runs: service, accounts })), accounts));
  return router;
}
