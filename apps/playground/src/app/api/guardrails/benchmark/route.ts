import { NextResponse } from 'next/server';
import {
  sanitize,
  rehydrate,
  checkInjection,
  auditPii,
  evaluateCircuitBreaker,
} from '@/engine/engine';
import { parseGuardedJson } from '@/lib/api-guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface BenchmarkRequestBody {
  iterations?: number;
  text?: string | Record<string, unknown> | unknown[];
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number(sorted[idx].toFixed(4));
}

function benchOp(iterations: number, fn: () => void) {
  for (let w = 0; w < 10; w++) fn();
  const samples: number[] = new Array(iterations);
  const startAll = performance.now();
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    fn();
    samples[i] = performance.now() - t0;
  }
  const totalMs = performance.now() - startAll;
  samples.sort((a, b) => a - b);

  return {
    iterations,
    opsPerSec: Math.round((iterations / Math.max(totalMs, 0.001)) * 1000),
    p50Ms: percentile(samples, 50),
    p95Ms: percentile(samples, 95),
    p99Ms: percentile(samples, 99),
  };
}

export async function POST(req: Request) {
  const parsed = await parseGuardedJson<BenchmarkRequestBody>(req);
  if (!parsed.ok) return parsed.response;

  const iterations = Math.min(Math.max(20, Number(parsed.data.iterations) || 150), 300);
  const sampleInput =
    parsed.data.text ??
    'Factura RO49AAAA1B31007593840000 pentru billing@apextech.ro, card 4532 0151 1283 0366, CNP 1800101010015.';

  const sanitizeRehydrate = benchOp(iterations, () => {
    const res = sanitize(sampleInput, {
      strategy: 'tokens',
      deterministicTokens: true,
      injectCanary: true,
    });
    rehydrate(res.sanitizedText ?? (res.sanitizedJson as Record<string, unknown>) ?? '', res.piiVault);
  });

  const injectionScan = benchOp(iterations, () => {
    checkInjection(sampleInput, { sensitivity: 'medium' });
  });

  const complianceAudit = benchOp(iterations, () => {
    auditPii(sampleInput);
  });

  const circuitBreaker = benchOp(iterations, () => {
    evaluateCircuitBreaker({
      model: 'claude-3-7-sonnet',
      promptTokens: 48_000,
      cachedPromptTokens: 20_000,
      completionTokens: 12_000,
      reasoningTokens: 4_000,
      iterationCount: 6,
      maxCostUsd: 0.35,
      maxIterations: 12,
    });
  });

  return NextResponse.json({
    runtime: `Node.js ${process.version}`,
    cryptoEngine: 'node:crypto (aes-256-gcm)',
    measuredAt: new Date().toISOString(),
    suites: [
      { id: 'roundtrip', label: 'Sanitize + AES-256-GCM + Rehydrate', ...sanitizeRehydrate },
      { id: 'injection', label: 'Multilingual Injection Check', ...injectionScan },
      { id: 'audit', label: 'GDPR / PCI-DSS Audit', ...complianceAudit },
      { id: 'circuit', label: 'Spend Circuit Breaker', ...circuitBreaker },
    ],
  });
}
