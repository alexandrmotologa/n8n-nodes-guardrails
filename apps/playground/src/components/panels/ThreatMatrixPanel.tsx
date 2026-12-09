'use client';

import { ShieldCheck, ShieldWarning, BracketsCurly } from '@phosphor-icons/react';
import type { ScanInjectionApiResponse } from '@/lib/types';

interface ThreatMatrixPanelProps {
  data: ScanInjectionApiResponse | null;
  loading: boolean;
}

export function ThreatMatrixPanel({ data, loading }: ThreatMatrixPanelProps) {
  if (loading && !data) {
    return (
      <div className="surface-card rounded-xl p-5 space-y-4">
        <div className="h-5 w-52 rounded bg-slate-800 animate-pulse" />
        <div className="h-24 w-full rounded bg-slate-800/80 animate-pulse" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="surface-card rounded-xl p-6 text-slate-300 text-sm">
        Run the pipeline to inspect multilingual injection signatures and sandwich framing.
      </div>
    );
  }

  const scorePct = Math.round(data.riskScore * 100);

  return (
    <div className="space-y-4">
      <div className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {data.blocked ? (
              <ShieldWarning size={20} weight="bold" className="text-rose-400 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck size={20} weight="bold" className="text-emerald-400 shrink-0" aria-hidden="true" />
            )}
            <h2 className="text-base font-semibold text-slate-100">Adversarial Threat Matrix</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-mono font-semibold whitespace-nowrap shrink-0 ${
                data.blocked
                  ? 'bg-rose-500/20 border border-rose-400/40 text-rose-200'
                  : 'bg-emerald-400/15 border border-emerald-400/30 text-emerald-300'
              }`}
            >
              {data.blocked ? 'BLOCKED' : 'SAFE'}
            </span>
            <span className="inline-flex items-center rounded-md bg-slate-800 border border-white/10 px-2.5 py-1 text-xs font-mono text-slate-300 tabular-nums whitespace-nowrap shrink-0">
              {data.elapsedMs.toFixed(2)} ms
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">
              Risk Score ({data.sensitivity} sensitivity)
            </span>
            <span className="font-mono font-semibold text-slate-100 tabular-nums">
              {data.riskScore.toFixed(2)} / 1.00 ({scorePct}%)
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-950 border border-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                data.blocked ? 'bg-rose-400' : scorePct > 25 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.max(4, scorePct)}%` }}
            />
          </div>
          {data.reason && (
            <p className="text-xs text-rose-200 bg-rose-950/40 border border-rose-400/25 rounded-lg p-3">
              {data.reason}
            </p>
          )}
        </div>

        {data.matchedVectors.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/90 text-slate-300 border-b border-white/10">
                <tr>
                  <th className="px-3 py-2 font-medium whitespace-nowrap">Rule ID</th>
                  <th className="px-3 py-2 font-medium whitespace-nowrap">Category</th>
                  <th className="px-3 py-2 font-medium whitespace-nowrap">Weight</th>
                  <th className="px-3 py-2 font-medium">Signature Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.matchedVectors.map((vec) => (
                  <tr key={vec.id} className="bg-slate-950/40">
                    <td className="px-3 py-2 font-mono text-rose-300 whitespace-nowrap">{vec.id}</td>
                    <td className="px-3 py-2 font-mono text-amber-200 whitespace-nowrap">{vec.category}</td>
                    <td className="px-3 py-2 font-mono text-slate-200 tabular-nums whitespace-nowrap">
                      {vec.weight.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-slate-300 min-w-[220px]">{vec.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-lg bg-slate-950/50 border border-white/10 p-3 text-xs text-slate-300">
            Zero adversarial injection signatures matched in raw or normalized NFKC text.
          </div>
        )}
      </div>

      <div className="surface-card rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BracketsCurly size={18} weight="bold" className="text-sky-400 shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-100">Sandwich Defense Prompt Boundary</h3>
          </div>
          <span className="rounded-md bg-slate-800 border border-white/10 px-2.5 py-1 text-xs font-mono text-slate-300 whitespace-nowrap shrink-0">
            {data.framingStyle}
          </span>
        </div>
        <pre className="rounded-lg bg-slate-950/90 border border-white/10 p-3.5 text-xs font-mono text-slate-200 overflow-x-auto whitespace-pre-wrap break-words leading-relaxed">
          {data.wrappedPrompt}
        </pre>
      </div>
    </div>
  );
}
