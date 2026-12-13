import { Router } from "express";
import type { HealthController } from "@/controllers/health.js";

export function createHealthRouter(health: HealthController): Router {
  const router = Router();
  router.get("/", health.check);
  return router;
}
