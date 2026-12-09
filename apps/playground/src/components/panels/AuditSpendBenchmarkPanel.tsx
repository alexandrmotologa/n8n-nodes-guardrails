'use client';

import {
  Scales,
  CurrencyDollar,
  Gauge,
  DownloadSimple,
  Play,
} from '@phosphor-icons/react';
import type {
  AuditApiResponse,
  BenchmarkApiResponse,
  SimulateSpendApiResponse,
} from '@/lib/types';

interface AuditSpendBenchmarkPanelProps {
  auditData: AuditApiResponse | null;
  spendData: SimulateSpendApiResponse | null;
  benchmarkData: BenchmarkApiResponse | null;
  benchmarkLoading: boolean;
  onRunBenchmark: () => Promise<void>;
  onDownloadWorkflow: () => void;
}

export function AuditSpendBenchmarkPanel({
  auditData,
  spendData,
  benchmarkData,
  benchmarkLoading,
  onRunBenchmark,
  onDownloadWorkflow,
}: AuditSpendBenchmarkPanelProps) {
  return (
    <div className="space-y-4">
      <div className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Scales size={20} weight="bold" className="text-sky-400 shrink-0" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-100">GDPR & PCI-DSS Readiness Audit</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {auditData && (
              <>
                <span
                  className={`rounded-md px-2.5 py-1 text-xs font-mono font-semibold whitespace-nowrap shrink-0 ${
                    auditData.gdprRiskLevel === 'HIGH'
                      ? 'bg-rose-500/20 border border-rose-400/40 text-rose-200'
                      : auditData.gdprRiskLevel === 'MEDIUM'
                        ? 'bg-amber-400/20 border border-amber-400/40 text-amber-200'
                        : 'bg-emerald-400/15 border border-emerald-400/30 text-emerald-300'
                  }`}
                >
                  GDPR {auditData.gdprRiskLevel}
                </span>
                <span className="rounded-md bg-slate-800 border border-white/10 px-2.5 py-1 text-xs font-mono text-slate-200 tabular-nums whitespace-nowrap shrink-0">
                  Score {auditData.complianceScore}/100
                </span>
              </>
            )}
            <button
              type="button"
              onClick={onDownloadWorkflow}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <DownloadSimple size={15} weight="bold" />
              <span>Export n8n JSON</span>
            </button>
          </div>
        </div>

        {auditData ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="surface-elevated rounded-lg p-3">
                <div className="text-xs text-slate-400">Detected Entities</div>
                <div className="text-lg font-mono font-semibold text-slate-100 tabular-nums mt-0.5">
                  {auditData.totalEntities}
                </div>
              </div>
              <div className="surface-elevated rounded-lg p-3">
                <div className="text-xs text-slate-400">PCI-DSS Card Scope</div>
                <div
                  className={`text-lg font-mono font-semibold mt-0.5 ${
                    auditData.pciDssImpact ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {auditData.pciDssImpact ? 'IMPACTED' : 'CLEAR'}
                </div>
              </div>
              <div className="surface-elevated rounded-lg p-3">
                <div className="text-xs text-slate-400">Credentials Exposed</div>
                <div
                  className={`text-lg font-mono font-semibold mt-0.5 ${
                    auditData.hasCredentials ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {auditData.hasCredentials ? 'DETECTED' : 'NONE'}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              {auditData.remediationTips.map((tip, i) => (
                <div
                  key={i}
                  className="rounded-lg bg-slate-950/60 border border-white/10 px-3.5 py-2.5 text-xs text-slate-200"
                >
                  {tip}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-300">Run pipeline to evaluate GDPR and PCI-DSS flags.</p>
        )}
      </div>

      <div className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <CurrencyDollar size={20} weight="bold" className="text-amber-400 shrink-0" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-100">Spend Circuit Breaker Simulation</h3>
          </div>
          {spendData && (
            <span
              className={`rounded-md px-2.5 py-1 text-xs font-mono font-semibold whitespace-nowrap shrink-0 ${
                spendData.trippedAtStep !== null
                  ? 'bg-amber-400/20 border border-amber-400/40 text-amber-200'
                  : 'bg-emerald-400/15 border border-emerald-400/30 text-emerald-300'
              }`}
            >
              {spendData.trippedAtStep !== null
                ? `Tripped at Step ${spendData.trippedAtStep}`
                : 'Within Budget'}
            </span>
          )}
        </div>

        {spendData ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="surface-elevated rounded-lg p-3">
                <div className="text-xs text-slate-400">Model Pricing Table</div>
                <div className="text-sm font-semibold text-slate-100 mt-0.5 truncate">
                  {spendData.modelDisplayName}
                </div>
              </div>
              <div className="surface-elevated rounded-lg p-3">
                <div className="text-xs text-slate-400">Uncapped Runaway Projection</div>
                <div className="text-lg font-mono font-semibold text-rose-300 tabular-nums mt-0.5">
                  ${spendData.projectedUncappedCostUsd.toFixed(4)}
                </div>
              </div>
              <div className="surface-elevated rounded-lg p-3">
                <div className="text-xs text-slate-400">Spend Prevented</div>
                <div className="text-lg font-mono font-semibold text-emerald-300 tabular-nums mt-0.5">
                  ${spendData.usdSaved.toFixed(4)}
                </div>
              </div>
            </div>

            <div className="rounded-lg bg-slate-950/75 border border-white/10 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-300 font-medium">
                  Cumulative Spend Curve vs. Budget Ceiling (${spendData.budgetUsd.toFixed(2)})
                </span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {spendData.timeline.length} simulated steps
                </span>
              </div>
              <div className="flex items-end gap-1 h-24 pt-2" role="img" aria-label="Step-by-step spend trajectory chart">
                {spendData.timeline.slice(0, 25).map((pt) => {
                  const maxCost = Math.max(
                    spendData.projectedUncappedCostUsd,
                    spendData.budgetUsd * 1.2,
                    0.01,
                  );
                  const heightPct = Math.max(8, Math.min(100, (pt.cumulativeCostUsd / maxCost) * 100));
                  return (
                    <div
                      key={pt.step}
                      title={`Step #${pt.step}: $${pt.cumulativeCostUsd.toFixed(4)} (${pt.status})`}
                      className="flex-1 h-full flex items-end"
                    >
                      <div
                        className={`w-full rounded-t transition-all ${
                          pt.status === 'BREACHED' ? 'bg-rose-400/85' : 'bg-emerald-400/85'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              tabIndex={0}
              aria-label="Spend circuit breaker step breakdown table"
              className="overflow-x-auto rounded-lg border border-slate-600 max-h-56 overflow-y-auto focus-visible:outline-2 focus-visible:outline-emerald-400"
            >
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/95 text-slate-300 border-b border-white/10 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 font-medium whitespace-nowrap">Step</th>
                    <th className="px-3 py-2 font-medium whitespace-nowrap">Cumulative Tokens</th>
                    <th className="px-3 py-2 font-medium whitespace-nowrap">Cost (USD)</th>
                    <th className="px-3 py-2 font-medium whitespace-nowrap">Breaker Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] font-mono">
                  {spendData.timeline.slice(0, 15).map((row) => (
                    <tr key={row.step} className="bg-slate-950/40">
                      <td className="px-3 py-2 text-slate-200 tabular-nums whitespace-nowrap">
                        #{row.step}
                      </td>
                      <td className="px-3 py-2 text-slate-300 tabular-nums whitespace-nowrap">
                        {row.totalTokens.toLocaleString('en-US')}
                      </td>
                      <td className="px-3 py-2 text-slate-100 tabular-nums whitespace-nowrap">
                        ${row.cumulativeCostUsd.toFixed(4)}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                            row.status === 'BREACHED'
                              ? 'bg-rose-500/20 text-rose-200'
                              : 'bg-emerald-400/15 text-emerald-300'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-300">Run pipeline to simulate multi-step token cost enforcement.</p>
        )}
      </div>

      <div className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Gauge size={20} weight="bold" className="text-emerald-400 shrink-0" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-100">Serverless Latency Benchmark (p50 / p95)</h3>
          </div>
          <button
            type="button"
            disabled={benchmarkLoading}
            onClick={() => void onRunBenchmark()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 border border-white/15 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[38px]"
          >
            <Play size={14} weight="fill" />
            <span>{benchmarkLoading ? 'Benchmarking...' : 'Run p50/p95 Benchmark'}</span>
          </button>
        </div>

        {benchmarkData ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-300">
              <span>{benchmarkData.runtime}</span>
              <span>|</span>
              <span>{benchmarkData.cryptoEngine}</span>
            </div>
            <div className="overflow-x-auto rounded-lg border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/90 text-slate-300 border-b border-white/10">
                  <tr>
                    <th className="px-3 py-2 font-medium whitespace-nowrap">Operation Suite</th>
                    <th className="px-3 py-2 font-medium whitespace-nowrap text-right">Throughput</th>
                    <th className="px-3 py-2 font-medium whitespace-nowrap text-right">p50 (ms)</th>
                    <th className="px-3 py-2 font-medium whitespace-nowrap text-right">p95 (ms)</th>
                    <th className="px-3 py-2 font-medium whitespace-nowrap text-right">p99 (ms)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] font-mono">
                  {benchmarkData.suites.map((suite) => (
                    <tr key={suite.id} className="bg-slate-950/40">
                      <td className="px-3 py-2 text-slate-200 font-sans whitespace-nowrap">{suite.label}</td>
                      <td className="px-3 py-2 text-emerald-300 tabular-nums text-right whitespace-nowrap">
                        {suite.opsPerSec.toLocaleString('en-US')} ops/s
                      </td>
                      <td className="px-3 py-2 text-slate-100 tabular-nums text-right whitespace-nowrap">
                        {suite.p50Ms.toFixed(3)}
                      </td>
                      <td className="px-3 py-2 text-sky-300 tabular-nums text-right whitespace-nowrap">
                        {suite.p95Ms.toFixed(3)}
                      </td>
                      <td className="px-3 py-2 text-slate-300 tabular-nums text-right whitespace-nowrap">
                        {suite.p99Ms.toFixed(3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-300">
            Click &quot;Run p50/p95 Benchmark&quot; to measure live Node.js AES-256-GCM and regex throughput on the serverless function.
          </p>
        )}
      </div>
    </div>
  );
}
