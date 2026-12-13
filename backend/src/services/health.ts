import type { HealthStore } from "@/stores/health.js";

export type DatabaseStatus = "up" | "down";

const DEFAULT_TIMEOUT_MS = 2000;

export class HealthService {
  constructor(
    private readonly store: Pick<HealthStore, "ping">,
    private readonly timeoutMs: number = DEFAULT_TIMEOUT_MS,
  ) {}

  /** Never throws: a failed or unanswered query is "down", and the cause stays in the server log. A timed-out query is not cancelled. */
  async checkDatabase(): Promise<DatabaseStatus> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error(`No answer within ${this.timeoutMs} ms`)), this.timeoutMs);
    });
    try {
      await Promise.race([this.store.ping(), timeout]);
      return "up";
    } catch (error) {
      console.error("Health check: the database is down", error);
      return "down";
    } finally {
      clearTimeout(timer);
    }
  }
}
