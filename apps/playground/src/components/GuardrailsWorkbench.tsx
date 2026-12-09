'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Play,
  DownloadSimple,
  LockKey,
  ShieldWarning,
  ArrowsClockwise,
  Scales,
  SlidersHorizontal,
} from '@phosphor-icons/react';
import {
  PRESET_SCENARIOS,
  buildN8nWorkflowJson,
  type PresetScenario,
  type ScenarioId,
} from '@/lib/scenarios';
import type {
  AuditApiResponse,
  BenchmarkApiResponse,
  RehydrateApiResponse,
  SanitizeApiResponse,
  ScanInjectionApiResponse,
  SimulateSpendApiResponse,
} from '@/lib/types';
import type {
  FramingStyle,
  InjectionSensitivity,
  MaskingStrategy,
  NationalIdRegion,
  PatternPack,
  TokenFormat,
} from '@/engine/engine';
import { VaultInspectorPanel } from '@/components/panels/VaultInspectorPanel';
import { ThreatMatrixPanel } from '@/components/panels/ThreatMatrixPanel';
import { RehydratePanel } from '@/components/panels/RehydratePanel';
import { AuditSpendBenchmarkPanel } from '@/components/panels/AuditSpendBenchmarkPanel';

type StageTab = 'vault' | 'threats' | 'rehydrate' | 'audit';

const MODEL_OPTIONS = [
  { id: 'gpt-4o', label: 'OpenAI GPT-4o' },
  { id: 'gpt-4o-mini', label: 'OpenAI GPT-4o Mini' },
  { id: 'claude-3-7-sonnet', label: 'Anthropic Claude 3.7 Sonnet' },
  { id: 'gemini-2-0-flash', label: 'Google Gemini 2.0 Flash' },
  { id: 'deepseek-reasoner', label: 'DeepSeek-R1' },
];

export function GuardrailsWorkbench() {
  const initialScenario = PRESET_SCENARIOS[0];

  const [activeScenario, setActiveScenario] = useState<ScenarioId>(initialScenario.id);
  const [activeTab, setActiveTab] = useState<StageTab>('vault');
  const [showMobilePolicy, setShowMobilePolicy] = useState(false);

  const [inputMode, setInputMode] = useState<'text' | 'json'>(initialScenario.inputMode);
  const [payloadText, setPayloadText] = useState<string>(initialScenario.payloadText);
  const [mockLlmOutput, setMockLlmOutput] = useState<string>(initialScenario.recommendedMockReply);

  // Policy settings
  const [strategy, setStrategy] = useState<MaskingStrategy>(initialScenario.defaults.strategy);
  const [tokenFormat, setTokenFormat] = useState<TokenFormat>(initialScenario.defaults.tokenFormat);
  const [deterministicTokens, setDeterministicTokens] = useState<boolean>(
    initialScenario.defaults.deterministicTokens,
  );
  const [injectCanary, setInjectCanary] = useState<boolean>(initialScenario.defaults.injectCanary);
  const [sensitivity, setSensitivity] = useState<InjectionSensitivity>(
    initialScenario.defaults.sensitivity,
  );
  const [framingStyle, setFramingStyle] = useState<FramingStyle>(
    initialScenario.defaults.framingStyle,
  );
  const [nationalIdRegions, setNationalIdRegions] = useState<NationalIdRegion[]>(
    initialScenario.defaults.nationalIdRegions,
  );
  const [patternPacks, setPatternPacks] = useState<PatternPack[]>(
    initialScenario.defaults.patternPacks,
  );
  const [vaultSecret, setVaultSecret] = useState<string>('');
  const [customRuleRegex, setCustomRuleRegex] = useState<string>('');

  // Spend breaker settings
  const [model, setModel] = useState<string>(initialScenario.defaults.model);
  const [promptTokens, setPromptTokens] = useState<number>(initialScenario.defaults.promptTokens);
  const [completionTokens, setCompletionTokens] = useState<number>(
    initialScenario.defaults.completionTokens,
  );
  const [callCount, setCallCount] = useState<number>(initialScenario.defaults.callCount);
  const [budgetUsd, setBudgetUsd] = useState<number>(initialScenario.defaults.budgetUsd);
  const [maxIterations, setMaxIterations] = useState<number>(initialScenario.defaults.maxIterations);

  // Results state
  const [sanitizeData, setSanitizeData] = useState<SanitizeApiResponse | null>(null);
  const [threatData, setThreatData] = useState<ScanInjectionApiResponse | null>(null);
  const [rehydrateData, setRehydrateData] = useState<RehydrateApiResponse | null>(null);
  const [auditData, setAuditData] = useState<AuditApiResponse | null>(null);
  const [spendData, setSpendData] = useState<SimulateSpendApiResponse | null>(null);
  const [benchmarkData, setBenchmarkData] = useState<BenchmarkApiResponse | null>(null);

  const [pipelineLoading, setPipelineLoading] = useState(false);
  const [rehydrateLoading, setRehydrateLoading] = useState(false);
  const [benchmarkLoading, setBenchmarkLoading] = useState(false);
  const [pipelineError, setPipelineError] = useState<string | null>(null);

  const payloadBytes = new TextEncoder().encode(payloadText).length;
  const maxPayloadBytes = 16 * 1024;
  const overPayloadLimit = payloadBytes > maxPayloadBytes;

  const parseStructuredPayload = useCallback(
    (raw: string, mode: 'text' | 'json'): string | Record<string, unknown> | unknown[] => {
      if (mode === 'text') return raw;
      try {
        return JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return raw;
      }
    },
    [],
  );

  const executePipeline = useCallback(
    async (overrides?: {
      rawText?: string;
      mode?: 'text' | 'json';
      mockReply?: string;
      cfg?: PresetScenario['defaults'];
      secret?: string;
      customRegex?: string;
    }) => {
      const rawText = overrides?.rawText ?? payloadText;
      const mode = overrides?.mode ?? inputMode;
      const cfg = overrides?.cfg;
      const activeStrategy = cfg?.strategy ?? strategy;
      const activeTokenFormat = cfg?.tokenFormat ?? tokenFormat;
      const activeDet = cfg?.deterministicTokens ?? deterministicTokens;
      const activeCanary = cfg?.injectCanary ?? injectCanary;
      const activeSensitivity = cfg?.sensitivity ?? sensitivity;
      const activeFraming = cfg?.framingStyle ?? framingStyle;
      const activeRegions = cfg?.nationalIdRegions ?? nationalIdRegions;
      const activePacks = cfg?.patternPacks ?? patternPacks;
      const activeModel = cfg?.model ?? model;
      const activePromptTokens = cfg?.promptTokens ?? promptTokens;
      const activeCompletionTokens = cfg?.completionTokens ?? completionTokens;
      const activeCallCount = cfg?.callCount ?? callCount;
      const activeBudgetUsd = cfg?.budgetUsd ?? budgetUsd;
      const activeMaxIterations = cfg?.maxIterations ?? maxIterations;
      const activeSecret = overrides?.secret ?? vaultSecret;
      const activeCustomRegex = overrides?.customRegex ?? customRuleRegex;

      const parsedPayload = parseStructuredPayload(rawText, mode);
      const customRules = activeCustomRegex.trim()
        ? [{ name: 'CUSTOM_RULE', regex: activeCustomRegex.trim() }]
        : undefined;

      setPipelineLoading(true);
      setPipelineError(null);

      try {
        const [sanRes, injRes, audRes, spdRes] = await Promise.all([
          fetch('/api/guardrails/sanitize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              payload: parsedPayload,
              strategy: activeStrategy,
              tokenFormat: activeTokenFormat,
              deterministicTokens: activeDet,
              injectCanary: activeCanary,
              secret: activeSecret || undefined,
              nationalIdRegions: activeRegions,
              patternPacks: activePacks,
              customRules,
            }),
          }),
          fetch('/api/guardrails/scan-injection', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: parsedPayload,
              sensitivity: activeSensitivity,
              framingStyle: activeFraming,
              enforceSandwichDefense: true,
            }),
          }),
          fetch('/api/guardrails/audit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              payload: parsedPayload,
              framework: cfg?.framework ?? 'both',
              nationalIdRegions: activeRegions,
              patternPacks: activePacks,
            }),
          }),
          fetch('/api/guardrails/simulate-spend', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: activeModel,
              promptTokens: activePromptTokens,
              completionTokens: activeCompletionTokens,
              cachedTokens: cfg?.cachedTokens ?? Math.round(activePromptTokens * 0.25),
              reasoningTokens: cfg?.reasoningTokens ?? 0,
              callCount: activeCallCount,
              budgetUsd: activeBudgetUsd,
              maxIterations: activeMaxIterations,
            }),
          }),
        ]);

        const [sanJson, injJson, audJson, spdJson] = await Promise.all([
          sanRes.json(),
          injRes.json(),
          audRes.json(),
          spdRes.json(),
        ]);

        if (!sanRes.ok) {
          setPipelineError(sanJson.error || 'Sanitize request failed.');
          return;
        }

        setSanitizeData(sanJson as SanitizeApiResponse);
        setThreatData(injJson as ScanInjectionApiResponse);
        setAuditData(audJson as AuditApiResponse);
        setSpendData(spdJson as SimulateSpendApiResponse);

        // Build clean mock LLM reply if placeholder present
        let replyToRehydrate = overrides?.mockReply ?? mockLlmOutput;
        if (sanJson.canaryToken && replyToRehydrate.includes('{{CANARY_PLACEHOLDER}}')) {
          replyToRehydrate = replyToRehydrate.replace('{{CANARY_PLACEHOLDER}}', sanJson.canaryToken);
          setMockLlmOutput(replyToRehydrate);
        }

        const rehRes = await fetch('/api/guardrails/rehydrate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            llmOutput: replyToRehydrate,
            vaultToken: sanJson.vaultToken,
            secret: activeSecret || undefined,
          }),
        });
        const rehJson = await rehRes.json();
        setRehydrateData(rehJson as RehydrateApiResponse);
      } catch {
        setPipelineError('Network error executing Guardrails API pipeline.');
      } finally {
        setPipelineLoading(false);
      }
    },
    [
      budgetUsd,
      callCount,
      completionTokens,
      customRuleRegex,
      deterministicTokens,
      framingStyle,
      injectCanary,
      inputMode,
      maxIterations,
      mockLlmOutput,
      model,
      nationalIdRegions,
      parseStructuredPayload,
      patternPacks,
      payloadText,
      promptTokens,
      sensitivity,
      strategy,
      tokenFormat,
      vaultSecret,
    ],
  );

  useEffect(() => {
    void executePipeline({
      rawText: initialScenario.payloadText,
      mode: initialScenario.inputMode,
      mockReply: initialScenario.recommendedMockReply,
      cfg: initialScenario.defaults,
    });
    // Run once on initial mount with initial scenario defaults
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectScenario = (scenario: PresetScenario) => {
    setActiveScenario(scenario.id);
    setInputMode(scenario.inputMode);
    setPayloadText(scenario.payloadText);
    setMockLlmOutput(scenario.recommendedMockReply);
    setStrategy(scenario.defaults.strategy);
    setTokenFormat(scenario.defaults.tokenFormat);
    setDeterministicTokens(scenario.defaults.deterministicTokens);
    setInjectCanary(scenario.defaults.injectCanary);
    setSensitivity(scenario.defaults.sensitivity);
    setFramingStyle(scenario.defaults.framingStyle);
    setNationalIdRegions(scenario.defaults.nationalIdRegions);
    setPatternPacks(scenario.defaults.patternPacks);
    setModel(scenario.defaults.model);
    setPromptTokens(scenario.defaults.promptTokens);
    setCompletionTokens(scenario.defaults.completionTokens);
    setCallCount(scenario.defaults.callCount);
    setBudgetUsd(scenario.defaults.budgetUsd);
    setMaxIterations(scenario.defaults.maxIterations);

    if (scenario.id === 'multilingual-canary') {
      setActiveTab('threats');
    } else if (scenario.id === 'runaway-spend') {
      setActiveTab('audit');
    } else {
      setActiveTab('vault');
    }

    void executePipeline({
      rawText: scenario.payloadText,
      mode: scenario.inputMode,
      mockReply: scenario.recommendedMockReply,
      cfg: scenario.defaults,
    });
  };

  const handleRunRehydrate = async (overrideText?: string) => {
    if (!sanitizeData?.vaultToken) return;
    setRehydrateLoading(true);
    try {
      const res = await fetch('/api/guardrails/rehydrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          llmOutput: overrideText ?? mockLlmOutput,
          vaultToken: sanitizeData.vaultToken,
          secret: vaultSecret || undefined,
        }),
      });
      const json = (await res.json()) as RehydrateApiResponse;
      setRehydrateData(json);
    } finally {
      setRehydrateLoading(false);
    }
  };

  const handleRunBenchmark = async () => {
    setBenchmarkLoading(true);
    try {
      const res = await fetch('/api/guardrails/benchmark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          iterations: 150,
          text: parseStructuredPayload(payloadText, inputMode),
        }),
      });
      const json = (await res.json()) as BenchmarkApiResponse;
      setBenchmarkData(json);
    } finally {
      setBenchmarkLoading(false);
    }
  };

  const handleDownloadWorkflow = () => {
    const content = buildN8nWorkflowJson({
      inputMode,
      strategy,
      tokenFormat,
      deterministicTokens,
      injectCanary,
      sensitivity,
      nationalIdRegions,
      patternPacks,
      model,
      maxCostUsd: budgetUsd,
      maxIterations,
    });
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `n8n-guardrails-${activeScenario}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const toggleRegion = (region: NationalIdRegion) => {
    setNationalIdRegions((prev) =>
      prev.includes(region) ? prev.filter((r) => r !== region) : [...prev, region],
    );
  };

  const togglePack = (pack: PatternPack) => {
    setPatternPacks((prev) =>
      prev.includes(pack) ? prev.filter((p) => p !== pack) : [...prev, pack],
    );
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B101B]/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-emerald-400/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
              <ShieldCheck size={20} weight="bold" className="text-emerald-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-slate-100 truncate">
                n8n-nodes-guardrails Playground
              </h1>
              <p className="text-xs text-slate-400 hidden sm:block truncate">
                Node.js AES-256-GCM PII Vault, Multilingual Injection Defense & Spend Circuit Breaker
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/guardrails/openapi.json"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center justify-center rounded-lg bg-slate-800 border border-white/15 px-3 py-2 text-xs font-mono text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              OpenAPI 3.1
            </a>
            <button
              type="button"
              onClick={() => setShowMobilePolicy((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 border border-white/15 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <SlidersHorizontal size={15} weight="bold" />
              <span>{showMobilePolicy ? 'Hide Config' : 'Scenarios & Policy'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadWorkflow}
              className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 border border-white/15 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <DownloadSimple size={15} weight="bold" />
              <span>Export n8n JSON</span>
            </button>
            <button
              type="button"
              disabled={pipelineLoading || overPayloadLimit}
              onClick={() => void executePipeline()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300 disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Play size={14} weight="fill" />
              <span>{pipelineLoading ? 'Executing...' : 'Run 4-Stage Pipeline'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-5 items-start">
        <aside
          className={`${
            showMobilePolicy ? 'block' : 'hidden'
          } lg:block space-y-4 bg-[#101726] border border-white/[0.08] rounded-xl p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]`}
        >
          <section className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-100">Preloaded Scenarios</h2>
            <div className="space-y-2">
              {PRESET_SCENARIOS.map((sc) => {
                const selected = activeScenario === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleSelectScenario(sc)}
                    className={`w-full text-left rounded-lg p-3 border transition-all active:scale-[0.99] ${
                      selected
                        ? 'bg-emerald-400/12 border-emerald-400/45 text-slate-100'
                        : 'bg-slate-900/65 border-white/10 text-slate-300 hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">{sc.title}</span>
                      <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-[11px] font-mono text-slate-300 uppercase whitespace-nowrap shrink-0">
                        {sc.inputMode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{sc.summary}</p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="pt-3 border-t border-white/10 space-y-3">
            <h2 className="text-sm font-semibold text-slate-100">Security Policy</h2>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="policy-strategy" className="block text-xs text-slate-300 mb-1">
                  Mask Strategy
                </label>
                <select
                  id="policy-strategy"
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value as MaskingStrategy)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-400 px-2.5 py-2 text-xs text-slate-100 min-h-[38px]"
                >
                  <option value="tokens">Synthetic Tokens</option>
                  <option value="redaction">Redaction</option>
                  <option value="partial">Partial Mask</option>
                  <option value="hash">SHA-256 Hash</option>
                </select>
              </div>
              <div>
                <label htmlFor="policy-format" className="block text-xs text-slate-300 mb-1">
                  Token Format
                </label>
                <select
                  id="policy-format"
                  value={tokenFormat}
                  onChange={(e) => setTokenFormat(e.target.value as TokenFormat)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-400 px-2.5 py-2 text-xs text-slate-100 min-h-[38px]"
                >
                  <option value="mustache">Mustache</option>
                  <option value="xml">XML Tag</option>
                  <option value="bracket">Bracket</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="policy-sensitivity" className="block text-xs text-slate-300 mb-1">
                  Injection Sensitivity
                </label>
                <select
                  id="policy-sensitivity"
                  value={sensitivity}
                  onChange={(e) => setSensitivity(e.target.value as InjectionSensitivity)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-400 px-2.5 py-2 text-xs text-slate-100 min-h-[38px]"
                >
                  <option value="low">Low (0.8)</option>
                  <option value="medium">Medium (0.5)</option>
                  <option value="high">High (0.3)</option>
                </select>
              </div>
              <div>
                <label htmlFor="policy-framing" className="block text-xs text-slate-300 mb-1">
                  Prompt Framing
                </label>
                <select
                  id="policy-framing"
                  value={framingStyle}
                  onChange={(e) => setFramingStyle(e.target.value as FramingStyle)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-400 px-2.5 py-2 text-xs text-slate-100 min-h-[38px]"
                >
                  <option value="xml_boundary">XML Boundary</option>
                  <option value="markdown_boundary">Markdown</option>
                  <option value="json_schema">JSON Schema</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-200">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deterministicTokens}
                  onChange={(e) => setDeterministicTokens(e.target.checked)}
                  className="h-4 w-4 accent-emerald-400 rounded"
                />
                <span>Deterministic token reuse</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={injectCanary}
                  onChange={(e) => setInjectCanary(e.target.checked)}
                  className="h-4 w-4 accent-emerald-400 rounded"
                />
                <span>Inject ephemeral canary tripwire</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs text-slate-300">National ID Validators</span>
              <div className="flex flex-wrap gap-2">
                {(['RO_CNP', 'US_SSN'] as NationalIdRegion[]).map((reg) => {
                  const active = nationalIdRegions.includes(reg);
                  return (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => toggleRegion(reg)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-mono border whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-emerald-400/15 border-emerald-400/40 text-emerald-200'
                          : 'bg-slate-950 border-white/15 text-slate-400'
                      }`}
                    >
                      {reg}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs text-slate-300">Compliance Pattern Packs</span>
              <div className="flex flex-wrap gap-2">
                {(['eu_invoice', 'dev_secrets', 'high_entropy'] as PatternPack[]).map((pk) => {
                  const active = patternPacks.includes(pk);
                  return (
                    <button
                      key={pk}
                      type="button"
                      onClick={() => togglePack(pk)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-mono border whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-sky-400/15 border-sky-400/40 text-sky-200'
                          : 'bg-slate-950 border-white/15 text-slate-400'
                      }`}
                    >
                      {pk}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="vault-secret" className="block text-xs text-slate-300 mb-1">
                AES-256-GCM Vault Secret (Optional)
              </label>
              <input
                id="vault-secret"
                type="password"
                value={vaultSecret}
                onChange={(e) => setVaultSecret(e.target.value)}
                placeholder="Uses built-in ephemeral seed if empty"
                className="w-full rounded-lg bg-slate-950 border border-slate-400 px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label htmlFor="custom-regex" className="block text-xs text-slate-300 mb-1">
                Custom Regex Rule (Optional)
              </label>
              <input
                id="custom-regex"
                type="text"
                value={customRuleRegex}
                onChange={(e) => setCustomRuleRegex(e.target.value)}
                placeholder="e.g. INV-\\d{4}-RO-\\d{4}"
                className="w-full rounded-lg bg-slate-950 border border-slate-400 px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-400"
              />
            </div>
          </section>

          <section className="pt-3 border-t border-white/10 space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-100">Spend Circuit Breaker</h2>
            <div>
              <label htmlFor="spend-model" className="block text-xs text-slate-300 mb-1">
                Provider Model Pricing
              </label>
              <select
                id="spend-model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-slate-100 min-h-[38px]"
              >
                {MODEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="spend-budget" className="block text-xs text-slate-300 mb-1">
                  Max Budget ($ USD)
                </label>
                <input
                  id="spend-budget"
                  type="number"
                  step="0.05"
                  min="0.01"
                  value={budgetUsd}
                  onChange={(e) => setBudgetUsd(Number(e.target.value))}
                  className="w-full rounded-lg bg-slate-950 border border-slate-400 px-2.5 py-2 text-xs font-mono text-slate-100 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="spend-calls" className="block text-xs text-slate-300 mb-1">
                  Simulated Loop Calls
                </label>
                <input
                  id="spend-calls"
                  type="number"
                  min="1"
                  max="100"
                  value={callCount}
                  onChange={(e) => setCallCount(Number(e.target.value))}
                  className="w-full rounded-lg bg-slate-950 border border-slate-400 px-2.5 py-2 text-xs font-mono text-slate-100 tabular-nums"
                />
              </div>
            </div>
          </section>
        </aside>

        <section className="min-w-0 space-y-4">
          <div className="surface-card rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor="inbound-payload" className="text-sm font-semibold text-slate-100">
                  Inbound Payload
                </label>
                <div className="inline-flex rounded-lg bg-slate-950 border border-white/10 p-0.5">
                  {(['text', 'json'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setInputMode(m)}
                      className={`rounded-md px-2.5 py-1 text-xs font-mono uppercase whitespace-nowrap shrink-0 ${
                        inputMode === m
                          ? 'bg-slate-800 text-slate-100 font-semibold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <span
                className={`text-xs font-mono tabular-nums whitespace-nowrap shrink-0 ${
                  overPayloadLimit ? 'text-rose-300' : 'text-slate-400'
                }`}
              >
                {payloadBytes.toLocaleString('en-US')} / 16,384 bytes
              </span>
            </div>

            <textarea
              id="inbound-payload"
              rows={6}
              value={payloadText}
              onChange={(e) => {
                setPayloadText(e.target.value);
                setActiveScenario('custom');
              }}
              className="w-full rounded-lg bg-slate-950/90 border border-slate-400 px-3.5 py-2.5 text-xs sm:text-sm font-mono text-slate-100 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-emerald-400"
            />

            {pipelineError && (
              <div
                role="alert"
                className="rounded-lg bg-rose-950/60 border border-rose-400/35 px-3.5 py-2.5 text-xs text-rose-200"
              >
                {pipelineError}
              </div>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Guardrails Pipeline Stages"
            className="flex items-center gap-2 overflow-x-auto pb-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'vault'}
              onClick={() => setActiveTab('vault')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium border transition-all whitespace-nowrap shrink-0 min-h-[42px] ${
                activeTab === 'vault'
                  ? 'bg-emerald-400/15 border-emerald-400/45 text-emerald-200'
                  : 'bg-[#151E2E] border-white/10 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <LockKey size={15} weight="bold" />
              <span>Sanitize & Vault</span>
              {sanitizeData && (
                <span className="rounded bg-slate-950/80 px-1.5 py-0.5 font-mono text-[11px] tabular-nums">
                  {sanitizeData.detectedPiiCount}
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'threats'}
              onClick={() => setActiveTab('threats')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium border transition-all whitespace-nowrap shrink-0 min-h-[42px] ${
                activeTab === 'threats'
                  ? 'bg-emerald-400/15 border-emerald-400/45 text-emerald-200'
                  : 'bg-[#151E2E] border-white/10 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <ShieldWarning size={15} weight="bold" />
              <span>Threat Matrix</span>
              {threatData && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${
                    threatData.blocked
                      ? 'bg-rose-500/25 text-rose-200'
                      : 'bg-slate-950/80 text-slate-300'
                  }`}
                >
                  {threatData.blocked ? 'BLOCKED' : 'SAFE'}
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'rehydrate'}
              onClick={() => setActiveTab('rehydrate')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium border transition-all whitespace-nowrap shrink-0 min-h-[42px] ${
                activeTab === 'rehydrate'
                  ? 'bg-emerald-400/15 border-emerald-400/45 text-emerald-200'
                  : 'bg-[#151E2E] border-white/10 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <ArrowsClockwise size={15} weight="bold" />
              <span>Rehydrate & Canary</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'audit'}
              onClick={() => setActiveTab('audit')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium border transition-all whitespace-nowrap shrink-0 min-h-[42px] ${
                activeTab === 'audit'
                  ? 'bg-emerald-400/15 border-emerald-400/45 text-emerald-200'
                  : 'bg-[#151E2E] border-white/10 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Scales size={15} weight="bold" />
              <span>Audit, Spend & p50/p95</span>
            </button>
          </div>

          <div aria-live="polite">
            {activeTab === 'vault' && (
              <VaultInspectorPanel
                data={sanitizeData}
                vaultSecret={vaultSecret}
                loading={pipelineLoading}
              />
            )}
            {activeTab === 'threats' && (
              <ThreatMatrixPanel data={threatData} loading={pipelineLoading} />
            )}
            {activeTab === 'rehydrate' && (
              <RehydratePanel
                sanitizeData={sanitizeData}
                rehydrateData={rehydrateData}
                mockLlmOutput={mockLlmOutput}
                onMockLlmOutputChange={setMockLlmOutput}
                onRunRehydrate={handleRunRehydrate}
                loading={rehydrateLoading}
              />
            )}
            {activeTab === 'audit' && (
              <AuditSpendBenchmarkPanel
                auditData={auditData}
                spendData={spendData}
                benchmarkData={benchmarkData}
                benchmarkLoading={benchmarkLoading}
                onRunBenchmark={handleRunBenchmark}
                onDownloadWorkflow={handleDownloadWorkflow}
              />
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
