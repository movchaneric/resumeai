// Rate limit for the Judge in the Eval script: the free Gemini tier allows a fixed number of requests per minute.
// Pure of the network: the clock and the sleep come in, so a test runs it on fake time.
import type { z } from "zod";
import type { LlmClient, LlmMessage } from "@/llm/llmClient.js";

export const WINDOW_MS = 60_000;

export type Clock = { now: () => number; sleep: (ms: number) => Promise<void> };

const realClock: Clock = { now: () => Date.now(), sleep: (ms) => new Promise((done) => setTimeout(done, ms)) };

/**
 * Wraps an LlmClient so at most `rpm` calls start in any rolling 60-second window. Callers queue in arrival order: each one takes
 * its slot only after the one before it has, so several callers waiting at once leave one by one, never as a burst. A call over the
 * limit waits until the oldest start in the window is 60 s old. Retries inside the inner client are not seen by this wrapper.
 */
export function rateLimitedLlm(inner: LlmClient, rpm: number, clock: Clock = realClock): LlmClient {
  const starts: number[] = [];
  let queue: Promise<void> = Promise.resolve();

  async function takeSlot(): Promise<void> {
    for (;;) {
      const now = clock.now();
      while (starts.length > 0 && now - starts[0]! >= WINDOW_MS) starts.shift();
      if (starts.length < rpm) {
        starts.push(now);
        return;
      }
      await clock.sleep(starts[0]! + WINDOW_MS - now);
    }
  }

  return {
    async structured<T>(schema: z.ZodType<T>, messages: LlmMessage[], options: { name: string }): Promise<T> {
      const turn = queue.then(takeSlot);
      queue = turn.catch(() => undefined);
      await turn;
      return inner.structured(schema, messages, options);
    },
  };
}
