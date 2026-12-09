import { NextResponse } from 'next/server';
import {
  evaluateCircuitBreaker,
  MODEL_PRICING_TABLE,
} from '@/engine/engine';
import { parseGuardedJson, roundMs } from '@/lib/api-guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface SimulateSpendRequestBody {
  model?: string;
  promptTokens?: number;
  completionTokens?: number;
  cachedTokens?: number;
  reasoningTokens?: number;
  callCount?: number;
  budgetUsd?: number;
  maxIterations?: number;
}

export async function POST(req: Request) {
  const parsed = await parseGuardedJson<SimulateSpendRequestBody>(req);
  if (!parsed.ok) return parsed.response;

  const {
    model = 'claude-3-7-sonnet',
    promptTokens = 12_000,
    completionTokens = 3_000,
    cachedTokens = 4_000,
    reasoningTokens = 1_500,
    callCount = 25,
    budgetUsd = 0.35,
    maxIterations = 12,
  } = parsed.data;

  const clampedCalls = Math.min(Math.max(1, Math.round(callCount)), 100);
  const t0 = performance.now();

  const timeline: Array<{
    step: number;
    cumulativeCostUsd: number;
    totalTokens: number;
    status: 'PASSED' | 'BREACHED';
    breachedReasons: string[];
  }> = [];

  let trippedAtStep: number | null = null;
  let costAtTrip = 0;

  for (let step = 1; step <= clampedCalls; step++) {
    const evalResult = evaluateCircuitBreaker({
      model,
      promptTokens: promptTokens * step,
      completionTokens: completionTokens * step,
      cachedPromptTokens: cachedTokens * step,
      reasoningTokens: reasoningTokens * step,
      iterationCount: step,
      maxCostUsd: budgetUsd,
      maxIterations,
    });

    if (evalResult.isBreached && trippedAtStep === null) {
      trippedAtStep = step;
      costAtTrip = evalResult.estimatedCostUsd;
    }

    timeline.push({
      step,
      cumulativeCostUsd: evalResult.estimatedCostUsd,
      totalTokens: evalResult.totalTokens,
      status: evalResult.status,
      breachedReasons: evalResult.breachedReasons,
    });
  }

  const finalUncapped = timeline[timeline.length - 1];
  const usdSaved = trippedAtStep !== null
    ? Number(Math.max(0, finalUncapped.cumulativeCostUsd - costAtTrip).toFixed(6))
    : 0;

  return NextResponse.json({
    model,
    modelDisplayName: MODEL_PRICING_TABLE[model]?.displayName ?? model,
    budgetUsd,
    maxIterations,
    callCount: clampedCalls,
    trippedAtStep,
    costAtTrip,
    projectedUncappedCostUsd: finalUncapped.cumulativeCostUsd,
    usdSaved,
    timeline,
    elapsedMs: roundMs(t0),
  });
}
