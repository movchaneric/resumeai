// Dev script: runs the Eval Set against the Judge model and prints an Eval Report (slice 9). Calls a real model.
// Run with `pnpm --filter backend eval [--tag regression|capability] [--case <id>] [--trials N] [--max-cost <usd>] [--max-calls N] [--parallel K] [--rpm N] [--out <file>]`.
// The markdown report goes to stdout (and to --out); progress and the estimate go to stderr. Needs no database.
import "dotenv/config";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import type { RunId } from "@resume-ai/shared";
import { LangChainLlmClient } from "@/llm/langChainLlmClient.js";
import { loadConfig } from "@/utils/config.js";
import { setupTracing } from "@/utils/tracing.js";
import { runInPipelineSpan } from "./extractReport.js";
import { mapPool } from "./stabilityReport.js";
import { EVAL_CASES } from "./evals/cases/index.js";
import { capRefusal, EVAL_DEFAULTS, parseEvalArgs, selectCases } from "./evals/evalArgs.js";
import { addUsage, costUsd, estimateRun, NO_USAGE } from "./evals/evalCost.js";
import { exitCodeOf, renderEvalReport, type CaseResult } from "./evals/evalReport.js";
import { rateLimitedLlm } from "./evals/rateLimit.js";
import { runTrial } from "./evals/runStep.js";

const USAGE = `Usage: pnpm --filter backend eval [--tag regression|capability] [--case <id>] [--trials N] [--max-cost <usd>] [--max-calls N] [--parallel K] [--rpm N] [--out <file>]

  --tag <tag>        only cases with this tag (regression or capability)
  --case <id>        only this case, for example 01-claim-only-skill-and-vague-years
  --trials N         Trials per case (default ${EVAL_DEFAULTS.trials})
  --max-cost <usd>   refuse to start if the estimated cost is above this (default ${EVAL_DEFAULTS.maxCost})
  --max-calls N      refuse to start if the estimated model calls are above this (default ${EVAL_DEFAULTS.maxCalls})
  --parallel K       at most K Trials at once (default ${EVAL_DEFAULTS.parallel}; the free Judge model has rate limits)
  --rpm N            at most N Judge calls start in any 60 seconds (default ${EVAL_DEFAULTS.rpm}; the free tier allows 15)
  --out <file>       also write the markdown report to this file
  --help             show this text

Exit codes: 0 when no Regression Case has a failing Trial, 2 when one does (the report is printed first),
1 for bad arguments, a cap refusal or an unexpected error.
Reads backend/.env. The Judge is LLM_JUDGE_MODEL (or LLM_MODEL). Needs no database.
The estimate is printed to stderr before any model call. The report holds case IDs, titles, Requirement IDs,
verdicts and critiques only, never CV text.`;

const JUDGE_RETRY_DELAYS_MS = [15_000, 30_000, 60_000];

const base = process.env.INIT_CWD ?? process.cwd();

async function main(): Promise<number> {
  const parsed = parseEvalArgs(process.argv.slice(2));
  if (!parsed.ok) {
    console.error(USAGE);
    return 1;
  }
  if (parsed.help) {
    console.log(USAGE);
    return 0;
  }
  const { trials, maxCost, maxCalls, parallel, rpm, out } = parsed;

  const cases = selectCases(EVAL_CASES, parsed);
  if (cases.length === 0) {
    console.error("No case matches --tag and --case.");
    return 1;
  }

  process.env.DATABASE_URL ??= "postgresql://unused:unused@localhost:5432/unused"; // loadConfig needs one; the script never connects
  const config = loadConfig();
  const judgeModel = config.llm.judgeModel;

  const estimate = estimateRun(cases, trials);
  const estimatedCost = costUsd(judgeModel, estimate);
  console.error(
    `Estimate: ${cases.length} case(s) x ${trials} Trial(s), ${estimate.calls} calls, about ${estimate.inputTokens} input and ${estimate.outputTokens} output tokens, $${estimatedCost.toFixed(4)} (judge ${judgeModel}; caps ${maxCalls} calls, $${maxCost}). At ${rpm} calls per minute it takes at least ${Math.ceil(estimate.calls / rpm)} min.`,
  );
  const refusal = capRefusal(estimate, estimatedCost, { maxCalls, maxCost });
  if (refusal !== null) {
    console.error(refusal);
    return 1;
  }

  const provider = setupTracing(config);
  // The throttle wraps the Judge here, so Step mode and the Run graph (`judgeLlm`) both go through it; Run mode's extraction is a stub
  // and is neither throttled nor counted. The client's own retries happen inside one throttled call and bypass the throttle, so their
  // delays are long enough for a 429 to clear within the per-minute window.
  const judge = rateLimitedLlm(new LangChainLlmClient({ ...config.llm, model: judgeModel, retryDelaysMs: JUDGE_RETRY_DELAYS_MS }), rpm);
  const jobs = cases.flatMap((c) => Array.from({ length: trials }, () => c));
  const start = performance.now();
  let done = 0;
  try {
    return await runInPipelineSpan(randomUUID() as RunId, async () => {
      const results = await mapPool(jobs.length, parallel, async (i) => {
        const trial = await runTrial(judge, jobs[i]!);
        console.error(`Trial ${++done}/${jobs.length} (${jobs[i]!.id}) done, ${Math.round((performance.now() - start) / 1000)} s`);
        return trial;
      });
      const caseResults: CaseResult[] = cases.map((c) => ({
        id: c.id,
        title: c.title,
        tags: c.tags,
        trials: results.filter((_, i) => jobs[i] === c),
      }));
      const actual = results.reduce((sum, r) => addUsage(sum, r.usage), NO_USAGE);
      const report = renderEvalReport({ judgeModel, trials, cases: caseResults, estimate, actual });
      console.log(report);
      if (out) {
        writeFileSync(resolve(base, out), report + "\n");
        console.error(`report written to ${resolve(base, out)}`);
      }
      return exitCodeOf(caseResults);
    });
  } catch (error) {
    console.error(`Unexpected ${error instanceof Error ? error.name : "Error"}`);
    return 1;
  } finally {
    await provider?.shutdown().catch(() => undefined);
  }
}

process.exitCode = await main();
