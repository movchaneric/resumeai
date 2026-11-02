import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { LlmClient } from "@/llm/llmClient.js";
import { rateLimitedLlm, WINDOW_MS, type Clock } from "./rateLimit.js";

/** A clock whose sleep moves time forward at once, so a test runs on fake time. */
function fakeClock(): Clock & { time: () => number } {
  let t = 0;
  return { now: () => t, sleep: async (ms) => void (t += ms), time: () => t };
}

function recordingLlm(clock: { time: () => number }): { llm: LlmClient; starts: number[] } {
  const starts: number[] = [];
  const llm: LlmClient = {
    async structured<T>(schema: z.ZodType<T>): Promise<T> {
      starts.push(clock.time());
      return schema.parse("ok");
    },
  };
  return { llm, starts };
}

const call = (llm: LlmClient) => llm.structured(z.string(), [], { name: "t" });

describe("rateLimitedLlm", () => {
  it("starts N calls at once and holds call N+1 until 60 s after the first", async () => {
    const clock = fakeClock();
    const { llm, starts } = recordingLlm(clock);
    const limited = rateLimitedLlm(llm, 3, clock);
    for (let i = 0; i < 4; i++) await call(limited);
    expect(starts).toEqual([0, 0, 0, WINDOW_MS]);
  });

  it("lets a call through once the window has emptied", async () => {
    const clock = fakeClock();
    const { llm, starts } = recordingLlm(clock);
    const limited = rateLimitedLlm(llm, 2, clock);
    await call(limited);
    await call(limited);
    await clock.sleep(WINDOW_MS + 5);
    await call(limited);
    expect(starts).toEqual([0, 0, WINDOW_MS + 5]);
  });

  it("queues concurrent callers in order, never above N in any 60 s window", async () => {
    const clock = fakeClock();
    const { llm, starts } = recordingLlm(clock);
    const limited = rateLimitedLlm(llm, 2, clock);
    await Promise.all(Array.from({ length: 7 }, () => call(limited)));
    expect(starts).toEqual([0, 0, WINDOW_MS, WINDOW_MS, 2 * WINDOW_MS, 2 * WINDOW_MS, 3 * WINDOW_MS]);
    for (let i = 2; i < starts.length; i++) expect(starts[i]! - starts[i - 2]!).toBeGreaterThanOrEqual(WINDOW_MS);
  });

  it("passes the result through and frees the queue after an inner failure", async () => {
    const clock = fakeClock();
    let first = true;
    const inner: LlmClient = {
      async structured<T>(schema: z.ZodType<T>): Promise<T> {
        if (first) {
          first = false;
          throw new Error("boom");
        }
        return schema.parse("ok");
      },
    };
    const limited = rateLimitedLlm(inner, 1, clock);
    await expect(call(limited)).rejects.toThrow("boom");
    await expect(call(limited)).resolves.toBe("ok");
  });
});
