import request from "supertest";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "@/app.js";
import { HealthService } from "@/services/health.js";
import { HealthStore } from "@/stores/health.js";
import { RunStore } from "@/stores/runs.js";
import { loadConfig } from "@/utils/config.js";
import { createPrisma } from "@/utils/db.js";
import { InProcessRunEvents } from "@/utils/runEvents.js";
import { FakeLlmClient } from "../fakes/fakeLlmClient.js";
import { FakeJobProfileCache } from "../fakes/jobProfileCache.js";
import { makeGraphRunner } from "../fakes/runGraph.js";

const config = loadConfig(process.env);
const prisma = createPrisma(config.databaseUrl);
const store = new RunStore(prisma);
const events = new InProcessRunEvents();
const llm = new FakeLlmClient();
const graphRunner = makeGraphRunner(store, llm, llm, new FakeJobProfileCache(), events);

const appWith = (health: Pick<HealthStore, "ping">) =>
  createApp({ store, config, graphRunner, events }, undefined, undefined, undefined, health);

const DOWN = { status: "error", database: "down" };
const failure = () => new Error("connect ECONNREFUSED db.internal:5432");
const hang = () => new Promise<void>(() => {});

const silenceLog = () => vi.spyOn(console, "error").mockImplementation(() => {});

afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  await prisma.$disconnect();
});

describe("GET /health", () => {
  it("answers 200 when the database is reachable, with no cookie or claim token", async () => {
    const res = await request(appWith(new HealthStore(prisma))).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", database: "up" });
  });

  it("answers 503 without the cause when the query fails, and logs the cause", async () => {
    const log = silenceLog();
    const error = failure();
    const res = await request(appWith({ ping: () => Promise.reject(error) })).get("/health");
    expect(res.status).toBe(503);
    expect(res.body).toEqual(DOWN);
    expect(res.text).not.toContain(error.message);
    expect(log).toHaveBeenCalledWith(expect.any(String), error);
  });

  it("answers 503 after about 2 seconds when the query hangs", async () => {
    silenceLog();
    const started = Date.now();
    const res = await request(appWith({ ping: hang })).get("/health");
    const elapsed = Date.now() - started;
    expect(res.status).toBe(503);
    expect(res.body).toEqual(DOWN);
    expect(elapsed).toBeGreaterThanOrEqual(1900);
    expect(elapsed).toBeLessThan(4000);
  });

  it("answers 200 again once the database is back, on the same app", async () => {
    silenceLog();
    const ping = vi.fn<() => Promise<void>>().mockRejectedValueOnce(failure()).mockResolvedValue();
    const app = appWith({ ping });

    const down = await request(app).get("/health");
    expect(down.status).toBe(503);
    const up = await request(app).get("/health");
    expect(up.status).toBe(200);
    expect(up.body).toEqual({ status: "ok", database: "up" });
  });
});

describe("HealthService", () => {
  it("takes a shorter timeout", async () => {
    silenceLog();
    await expect(new HealthService({ ping: hang }, 10).checkDatabase()).resolves.toBe("down");
  });
});
