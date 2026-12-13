import type { Request, Response } from "express";
import type { HealthService } from "@/services/health.js";

export class HealthController {
  constructor(private readonly service: HealthService) {}

  check = async (_req: Request, res: Response): Promise<void> => {
    const database = await this.service.checkDatabase();
    if (database === "up") res.json({ status: "ok", database });
    else res.status(503).json({ status: "error", database });
  };
}
