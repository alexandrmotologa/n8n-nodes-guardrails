'use client';

import { useState, Fragment } from 'react';
import { LockKey, ShieldWarning, Copy, Check, Key, TerminalWindow } from '@phosphor-icons/react';
import type { SanitizeApiResponse } from '@/lib/types';

interface VaultInspectorPanelProps {
  data: SanitizeApiResponse | null;
  vaultSecret: string;
  loading: boolean;
}

const TOKEN_HIGHLIGHT_REGEX =
  /(\{\{[A-Z0-9_]+_\d+\}\}|<PII_[A-Z0-9_]+_\d+\/>|\[PII_[A-Z0-9_]+_\d+\]|\[REDACTED_[A-Z0-9_]+\]|\[HASH:[a-f0-9]{16}\]|\[SEC_CANARY_[a-f0-9]+\])/g;

function renderHighlightedMask(text: string) {
  const parts = text.split(TOKEN_HIGHLIGHT_REGEX);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (TOKEN_HIGHLIGHT_REGEX.test(part)) {
      TOKEN_HIGHLIGHT_REGEX.lastIndex = 0;
      const isCanary = part.startsWith('[SEC_CANARY_');
      return (
        <mark
          key={idx}
          className={`rounded px-1 py-0.5 font-semibold ${
            isCanary
              ? 'bg-sky-400/20 text-sky-200 border border-sky-400/35'
              : 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/35'
          }`}
        >
          {part}
        </mark>
      );
    }
    TOKEN_HIGHLIGHT_REGEX.lastIndex = 0;
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function VaultInspectorPanel({ data, vaultSecret, loading }: VaultInspectorPanelProps) {
  const [copiedVault, setCopiedVault] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [showCurl, setShowCurl] = useState(false);
  const [tamperProbe, setTamperProbe] = useState<{
    status: 'idle' | 'testing' | 'rejected' | 'error';
    message?: string;
    tamperedSegment?: string;
  }>({ status: 'idle' });

  const handleCopyVault = async () => {
    if (!data?.vaultToken) return;
    await navigator.clipboard.writeText(data.vaultToken);
    setCopiedVault(true);
    setTimeout(() => setCopiedVault(false), 1800);
  };

  const handleSimulateTamper = async () => {
    if (!data?.vaultToken) return;
    setTamperProbe({ status: 'testing' });
    const parts = data.vaultToken.split('.');
    if (parts.length !== 4) return;
    const origTag = parts[2];
    const flipped = (origTag[0] === 'A' ? 'B' : 'A') + origTag.slice(1);
    const tamperedVault = [parts[0], parts[1], flipped, parts[3]].join('.');

    try {
      const res = await fetch('/api/guardrails/rehydrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          llmOutput: data.maskedText ?? data.maskedJson ?? 'probe',
          vaultToken: tamperedVault,
          secret: vaultSecret || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok && json.authFailed) {
        setTamperProbe({
          status: 'rejected',
          message: json.error,
          tamperedSegment: flipped,
        });
      } else {
        setTamperProbe({
          status: 'error',
          message: 'Unexpected response while probing tampered tag.',
        });
      }
    } catch {
      setTamperProbe({ status: 'error', message: 'Network error testing tampered vault.' });
    }
  };

  if (loading && !data) {
    return (
      <div className="surface-card rounded-xl p-5 space-y-4">
        <div className="h-5 w-48 rounded bg-slate-800 animate-pulse" />
        <div className="h-28 w-full rounded bg-slate-800/80 animate-pulse" />
        <div className="h-20 w-full rounded bg-slate-800/80 animate-pulse" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="surface-card rounded-xl p-6 text-slate-300 text-sm">
        Run the pipeline to inspect masked tokens and the AES-256-GCM vault structure.
      </div>
    );
  }

  const maskedPreview =
    data.maskedText !== undefined
      ? data.maskedText
      : JSON.stringify(data.maskedJson, null, 2);

  return (
    <div className="space-y-4">
      <div className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <LockKey size={20} weight="bold" className="text-emerald-400 shrink-0" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-100">Inbound Sanitized Output</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-1 text-xs font-mono font-medium text-emerald-300 tabular-nums whitespace-nowrap shrink-0">
              {data.detectedPiiCount} PII masked
            </span>
            <span className="inline-flex items-center rounded-md bg-slate-800 border border-white/10 px-2.5 py-1 text-xs font-mono text-slate-300 tabular-nums whitespace-nowrap shrink-0">
              {data.elapsedMs.toFixed(2)} ms
            </span>
          </div>
        </div>

        <pre className="rounded-lg bg-slate-950/90 border border-white/10 p-3.5 text-xs sm:text-sm font-mono text-slate-200 overflow-x-auto whitespace-pre-wrap break-words leading-relaxed">
          {renderHighlightedMask(maskedPreview)}
        </pre>

        {data.canaryToken && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sky-950/50 border border-sky-400/25 px-3.5 py-2.5 text-xs">
            <span className="text-sky-200 font-medium">Ephemeral Canary Tripwire Armed</span>
            <code className="font-mono text-sky-300 break-all">{data.canaryToken}</code>
          </div>
        )}

        {data.entitiesFound.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/90 text-slate-300 border-b border-white/10">
                <tr>
                  <th className="px-3 py-2 font-medium whitespace-nowrap">Entity Type</th>
                  <th className="px-3 py-2 font-medium whitespace-nowrap">Redacted Preview</th>
                  <th className="px-3 py-2 font-medium whitespace-nowrap">Offsets</th>
                  <th className="px-3 py-2 font-medium whitespace-nowrap text-right">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-mono">
                {data.entitiesFound.map((ent, idx) => (
                  <tr key={`${ent.type}-${ent.startIndex}-${idx}`} className="bg-slate-950/40">
                    <td className="px-3 py-2 text-emerald-300 whitespace-nowrap">{ent.type}</td>
                    <td className="px-3 py-2 text-slate-200 whitespace-nowrap">{ent.originalPreview}</td>
                    <td className="px-3 py-2 text-slate-400 tabular-nums whitespace-nowrap">
                      {ent.startIndex}..{ent.endIndex}
                    </td>
                    <td className="px-3 py-2 text-slate-200 tabular-nums text-right whitespace-nowrap">
                      {(ent.confidence * 100).toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Key size={20} weight="bold" className="text-sky-400 shrink-0" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-100">AES-256-GCM Encrypted Vault Inspector</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyVault}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 border border-white/15 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[38px]"
            >
              {copiedVault ? <Check size={14} weight="bold" /> : <Copy size={14} />}
              <span>{copiedVault ? 'Copied' : 'Copy Token'}</span>
            </button>
            <button
              type="button"
              onClick={handleSimulateTamper}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400/15 border border-amber-400/35 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-400/25 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <ShieldWarning size={14} weight="bold" />
              <span>Test Tamper Rejection</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="surface-elevated rounded-lg p-3 min-w-0">
            <div className="text-xs text-slate-400 mb-1">Version</div>
            <code className="text-xs font-mono text-emerald-300 break-all">{data.vaultBreakdown.version}</code>
          </div>
          <div className="surface-elevated rounded-lg p-3 min-w-0">
            <div className="text-xs text-slate-400 mb-1">12-Byte IV (base64url)</div>
            <code className="text-xs font-mono text-sky-300 break-all">{data.vaultBreakdown.iv}</code>
          </div>
          <div className="surface-elevated rounded-lg p-3 min-w-0">
            <div className="text-xs text-slate-400 mb-1">16-Byte Auth Tag</div>
            <code className="text-xs font-mono text-amber-300 break-all">{data.vaultBreakdown.authTag}</code>
          </div>
          <div className="surface-elevated rounded-lg p-3 min-w-0">
            <div className="text-xs text-slate-400 mb-1">Ciphertext Bytes</div>
            <code className="text-xs font-mono text-slate-200 tabular-nums">
              {data.vaultBreakdown.ciphertext.length} chars
            </code>
          </div>
        </div>

        <div
          tabIndex={0}
          aria-label="Encrypted AES-256-GCM vault token string"
          className="rounded-lg bg-slate-950/90 border border-slate-600 p-3 text-xs font-mono text-slate-300 break-all max-h-28 overflow-y-auto focus-visible:outline-2 focus-visible:outline-emerald-400"
        >
          {data.vaultToken}
        </div>

        <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowCurl((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 border border-slate-500 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 whitespace-nowrap shrink-0 min-h-[36px]"
          >
            <TerminalWindow size={14} weight="bold" />
            <span>{showCurl ? 'Hide API cURL' : 'Show API cURL'}</span>
          </button>
          {showCurl && (
            <button
              type="button"
              onClick={async () => {
                const snippet = `curl -X POST https://<your-playground-url>/api/guardrails/sanitize \\\n  -H "Content-Type: application/json" \\\n  -d '{"text":"Contact billing@nordiccloud.ro IBAN RO49AAAA1B31007593840000","strategy":"tokens"}'`;
                await navigator.clipboard.writeText(snippet);
                setCopiedCurl(true);
                setTimeout(() => setCopiedCurl(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 border border-slate-500 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 whitespace-nowrap shrink-0 min-h-[36px]"
            >
              {copiedCurl ? <Check size={14} weight="bold" /> : <Copy size={14} />}
              <span>{copiedCurl ? 'Copied cURL' : 'Copy cURL'}</span>
            </button>
          )}
        </div>

        {showCurl && (
          <pre className="rounded-lg bg-slate-950/90 border border-white/10 p-3 text-xs font-mono text-slate-200 overflow-x-auto whitespace-pre-wrap break-words">
            {`curl -X POST /api/guardrails/sanitize \\\n  -H "Content-Type: application/json" \\\n  -d '{"text":"Contact billing@nordiccloud.ro IBAN RO49AAAA1B31007593840000","strategy":"tokens"}'`}
          </pre>
        )}

        {tamperProbe.status === 'rejected' && (
          <div
            role="status"
            className="rounded-lg bg-emerald-950/50 border border-emerald-400/30 p-3 text-xs text-emerald-200 space-y-1"
          >
            <div className="font-semibold text-emerald-300">
              Tampered Auth Tag Rejected by node:crypto AES-256-GCM
            </div>
            <div className="font-mono text-slate-300 break-all">
              Mutated tag: {tamperProbe.tamperedSegment} | Error: {tamperProbe.message}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
