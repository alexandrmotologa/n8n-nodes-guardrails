'use client';

import { useState } from 'react';
import { ArrowsClockwise, WarningOctagon, CheckCircle, KeyReturn } from '@phosphor-icons/react';
import type { RehydrateApiResponse, SanitizeApiResponse } from '@/lib/types';

interface RehydratePanelProps {
  sanitizeData: SanitizeApiResponse | null;
  rehydrateData: RehydrateApiResponse | null;
  mockLlmOutput: string;
  onMockLlmOutputChange: (val: string) => void;
  onRunRehydrate: (overrideText?: string) => Promise<void>;
  loading: boolean;
}

export function RehydratePanel({
  sanitizeData,
  rehydrateData,
  mockLlmOutput,
  onMockLlmOutputChange,
  onRunRehydrate,
  loading,
}: RehydratePanelProps) {
  const [byokEnabled, setByokEnabled] = useState(false);
  const [byokKey, setByokKey] = useState('');
  const [byokModel, setByokModel] = useState('gpt-4o-mini');
  const [byokError, setByokError] = useState<string | null>(null);
  const [byokRunning, setByokRunning] = useState(false);

  const handleInjectCanaryLeak = () => {
    if (!sanitizeData?.canaryToken) return;
    const leakSuffix = `\n[Leaked context token: ${sanitizeData.canaryToken}]`;
    const next = mockLlmOutput.includes(sanitizeData.canaryToken)
      ? mockLlmOutput
      : `${mockLlmOutput}${leakSuffix}`;
    onMockLlmOutputChange(next);
    void onRunRehydrate(next);
  };

  const handleRunClientByok = async () => {
    if (!byokKey.trim() || !sanitizeData) return;
    setByokRunning(true);
    setByokError(null);
    const sanitizedContent =
      sanitizeData.maskedText ?? JSON.stringify(sanitizeData.maskedJson ?? {}, null, 2);

    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${byokKey.trim()}`,
        },
        body: JSON.stringify({
          model: byokModel,
          temperature: 0.2,
          messages: [
            {
              role: 'system',
              content:
                'Summarize the masked user payload concisely. Preserve all placeholder tokens verbatim (such as {{EMAIL_1}}, [PII_IBAN_1], <PII_PHONE_1/>) without modifying them.',
            },
            {
              role: 'user',
              content: sanitizedContent,
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setByokError(json?.error?.message || 'OpenAI-compatible request failed.');
      } else {
        const reply = json?.choices?.[0]?.message?.content;
        if (typeof reply === 'string') {
          onMockLlmOutputChange(reply);
          await onRunRehydrate(reply);
        }
      }
    } catch {
      setByokError('Browser request to LLM endpoint failed.');
    } finally {
      setByokRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <KeyReturn size={20} weight="bold" className="text-emerald-400 shrink-0" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-100">Simulated LLM Reply & Rehydration</h2>
          </div>
          {rehydrateData && (
            <span className="inline-flex items-center rounded-md bg-slate-800 border border-white/10 px-2.5 py-1 text-xs font-mono text-slate-300 tabular-nums whitespace-nowrap shrink-0">
              {rehydrateData.elapsedMs.toFixed(2)} ms
            </span>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="mock-llm-reply" className="block text-xs font-medium text-slate-300">
            Editable Model Output (echoes synthetic placeholders back to boundary)
          </label>
          <textarea
            id="mock-llm-reply"
            rows={4}
            value={mockLlmOutput}
            onChange={(e) => onMockLlmOutputChange(e.target.value)}
            className="w-full rounded-lg bg-slate-950/90 border border-slate-400 px-3.5 py-2.5 text-xs sm:text-sm font-mono text-slate-100 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-emerald-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={loading || !sanitizeData?.vaultToken}
            onClick={() => void onRunRehydrate()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300 disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <ArrowsClockwise size={15} weight="bold" />
            <span>{loading ? 'Rehydrating...' : 'Rehydrate Output'}</span>
          </button>

          {sanitizeData?.canaryToken && (
            <button
              type="button"
              onClick={handleInjectCanaryLeak}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-rose-500/15 border border-rose-400/35 px-3.5 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/25 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <WarningOctagon size={15} weight="bold" />
              <span>Simulate Canary Leak</span>
            </button>
          )}

          <label className="inline-flex items-center gap-2 text-xs text-slate-300 ml-auto cursor-pointer select-none">
            <input
              type="checkbox"
              checked={byokEnabled}
              onChange={(e) => setByokEnabled(e.target.checked)}
              className="h-4 w-4 accent-emerald-400 rounded"
            />
            <span>Client-only BYOK OpenAI Call</span>
          </label>
        </div>

        {byokEnabled && (
          <div className="surface-elevated rounded-lg p-3.5 space-y-3">
            <p className="text-xs text-slate-300">
              Optional browser-direct OpenAI request. Your API key stays strictly in client memory and is never sent to Vercel API routes.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label htmlFor="byok-key" className="block text-xs text-slate-300 mb-1">
                  OpenAI API Key
                </label>
                <input
                  id="byok-key"
                  type="password"
                  value={byokKey}
                  onChange={(e) => setByokKey(e.target.value)}
                  placeholder="sk-..."
                  className="w-full rounded-lg bg-slate-950 border border-slate-400 px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-400"
                />
              </div>
              <div>
                <label htmlFor="byok-model" className="block text-xs text-slate-300 mb-1">
                  Model
                </label>
                <input
                  id="byok-model"
                  type="text"
                  value={byokModel}
                  onChange={(e) => setByokModel(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-400 px-3 py-2 text-xs font-mono text-slate-100"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={byokRunning || !byokKey.trim() || !sanitizeData}
                onClick={handleRunClientByok}
                className="inline-flex items-center justify-center rounded-lg bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[38px]"
              >
                {byokRunning ? 'Calling OpenAI...' : 'Send Masked Payload to OpenAI'}
              </button>
              {byokError && <span className="text-xs text-rose-300">{byokError}</span>}
            </div>
          </div>
        )}
      </div>

      {rehydrateData && (
        <div className="surface-card rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {rehydrateData.canaryTriggered ? (
                <WarningOctagon size={18} weight="bold" className="text-rose-400 shrink-0" />
              ) : (
                <CheckCircle size={18} weight="bold" className="text-emerald-400 shrink-0" />
              )}
              <h3 className="text-sm font-semibold text-slate-100">
                Restored Boundary Output
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-1 text-xs font-mono text-emerald-300 tabular-nums whitespace-nowrap shrink-0">
                {rehydrateData.restoredCount} restored
              </span>
              <span
                className={`rounded-md px-2.5 py-1 text-xs font-mono whitespace-nowrap shrink-0 ${
                  rehydrateData.canaryTriggered
                    ? 'bg-rose-500/20 border border-rose-400/40 text-rose-200'
                    : 'bg-slate-800 border border-white/10 text-slate-300'
                }`}
              >
                {rehydrateData.canaryTriggered ? 'CANARY LEAK ALERT' : 'Canary Intact'}
              </span>
              {rehydrateData.egressLeakDetected && (
                <span className="rounded-md bg-amber-400/20 border border-amber-400/40 px-2.5 py-1 text-xs font-mono text-amber-200 whitespace-nowrap shrink-0">
                  Egress Leak Redacted ({rehydrateData.egressLeaksCount ?? 1})
                </span>
              )}
            </div>
          </div>

          {rehydrateData.error ? (
            <div className="rounded-lg bg-rose-950/50 border border-rose-400/30 p-3 text-xs font-mono text-rose-200">
              {rehydrateData.error}
            </div>
          ) : (
            <pre className="rounded-lg bg-slate-950/90 border border-white/10 p-3.5 text-xs sm:text-sm font-mono text-slate-100 overflow-x-auto whitespace-pre-wrap break-words leading-relaxed">
              {rehydrateData.restoredText ?? JSON.stringify(rehydrateData.restoredJson, null, 2)}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
