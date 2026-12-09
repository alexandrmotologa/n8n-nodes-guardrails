<div align="center">
  <img src="docs/images/logo.png?raw=true" alt="n8n-nodes-guardrails Logo" width="130" style="border-radius: 26px;" />
  <h1>n8n-nodes-guardrails</h1>
  <p><strong>Zero-leak bidirectional PII masking, prompt injection defense, spend circuit breaker, and GDPR audit engine for n8n AI workflows.</strong></p>
  <p>
    <a href="https://n8n-nodes-guardrails-playground.vercel.app"><img src="https://img.shields.io/badge/Live%20Interactive%20Playground-No%20Install-00e5a0.svg?style=for-the-badge" alt="Live Interactive Playground"></a>
  </p>
  <p>
    <a href="https://github.com/alexandrmotologa/n8n-nodes-guardrails/actions"><img src="https://img.shields.io/badge/tests-78%20passed-00e5a0.svg?style=flat-square" alt="Tests"></a>
    <a href="https://www.npmjs.com/package/n8n-nodes-guardrails"><img src="https://img.shields.io/npm/v/n8n-nodes-guardrails.svg?style=flat-square&color=00c2ff" alt="npm version"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-7b61ff.svg?style=flat-square" alt="License"></a>
    <a href="https://n8n.io"><img src="https://img.shields.io/badge/n8n-community%20node-ff6d5a.svg?style=flat-square" alt="n8n Community"></a>
  </p>
</div>

---

<div align="center">
  <img src="docs/images/n8n_nodes_guardrails_demo.gif" alt="n8n-nodes-guardrails Live Playground Walkthrough" width="900" style="border-radius: 12px; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.45);" />
</div>

---

## Live Interactive Playground (No Install)

Test the complete 4-stage Node.js engine directly in your browser without installing n8n locally:

**[Launch Live Playground: https://n8n-nodes-guardrails-playground.vercel.app](https://n8n-nodes-guardrails-playground.vercel.app)**

- **4 Preloaded Security Scenarios**: EU/RO Invoice & KYC Leak, Multilingual Prompt Injection + Canary Leak (including Romanian diacritics), Runaway Agent Loop Spend Breaker, and Custom Payload Mode.
- **AES-256-GCM Encrypted Vault Inspector**: Inspect live `v1.<iv>.<tag>.<ciphertext>` segments, trigger tamper-rejection tests, and verify canary leak detection.
- **Live Serverless p50/p95 Benchmark**: Measure real Node.js execution latency on Vercel serverless functions.
- **1-Click n8n Workflow Export**: Download a pre-configured, ready-to-import n8n workflow JSON matching your active policy.

---

## Overview

Deploying Large Language Models in n8n workflows exposes automation pipelines to data privacy risks, injection attacks, and runaway execution costs. `n8n-nodes-guardrails` acts as a security boundary directly before and after model nodes:

- **Inbound PII Sanitization**: Identifies payment cards (Luhn Mod 10), IBANs (ISO 7064 Mod 97), emails, phone numbers, national IDs (US SSN, Romanian CNP), and provider credentials (OpenAI, Anthropic, Google Gemini, Stripe, AWS, GitHub, Bearer, PEM private keys).
- **Compliance Pattern Packs & Regional Filtering**: Includes opt-in `eu_invoice` (Romanian CUI/CIF and EU VAT IDs), `dev_secrets` (JWTs and Slack tokens), and `high_entropy` (Shannon entropy detector) packs, plus regional National ID selection (`RO_CNP`, `US_SSN`).
- **Deterministic Entity Mapping & Deep JSON Traversal**: Recursively masks nested JSON objects and arrays while preserving schema keys and reusing identical tokens for duplicate entities.
- **Outbound Rehydration, Streaming & Egress Scan**: Restores real values using an authenticated `node:crypto` AES-256-GCM vault (`v1` or `v2` with `keyId`/`keyRing` rotation and optional `ttlSeconds`), supports SSE chunk streaming via `createRehydrateStream`, and optionally scans outbound replies for unmasked PII/credentials (`scanOutputForNewPii`).
- **Adversarial Injection Scanner**: Uses NFKD diacritic stripping and zero-width normalization to catch jailbreaks, delimiter breakouts, base64 payloads, markdown image exfiltration, and multilingual overrides in English, Romanian, Spanish, French, German, Italian, and Portuguese.
- **Spend and Loop Circuit Breaker**: Tracks cumulative token counts, prompt cache hits, reasoning tokens, and estimated costs across OpenAI, Anthropic, Google Gemini, and DeepSeek models.
- **Compliance Auditing**: Compiles GDPR and PCI-DSS readiness reports without mutating underlying payload data.
- **Defensive Prompt Wrapper**: Encloses untrusted user submissions in XML, Markdown, or JSON schema sandwich boundaries.

---

## Visual Tour

### Interactive Security Workbench (Sanitize & AES-256-GCM Vault)
Live EU/RO invoice masking with highlighted deterministic tokens, entity offset table, and 4-segment AES-256-GCM vault inspection.
<p align="center">
  <img src="docs/images/n8n_nodes_guardrails_dashboard.png" alt="Interactive Security Workbench" width="900" style="border-radius: 10px;" />
</p>

### Spend Circuit Breaker, GDPR Audit & Serverless Benchmark
Step-by-step cost curve tripping before runaway overspend alongside live `p50`/`p95` serverless throughput metrics.
<p align="center">
  <img src="docs/images/n8n_nodes_guardrails_audit.png" alt="Spend Circuit Breaker and Benchmark" width="900" style="border-radius: 10px;" />
</p>

### Verification Suite & Benchmark Output
12 Vitest suites (78 passing tests), GuardJail adversarial corpus accuracy (20/20 recall, 0% false positives), and reproducible 1,000-payload throughput benchmarks (`docs/BENCHMARKS.md`).
<p align="center">
  <img src="docs/images/n8n_nodes_guardrails_terminal.png" alt="Test Execution Suite and Benchmarks" width="900" style="border-radius: 10px;" />
</p>

### Mobile Responsive Operations View
Compact single-column layout verified at `390x844` with zero horizontal overflow or button text wrapping.
<p align="center">
  <img src="docs/images/n8n_nodes_guardrails_mobile.png" alt="Mobile Operations View" width="420" style="border-radius: 10px;" />
</p>

---

## Performance Benchmarks

Measured on Node.js v24.12.0 via `npm run benchmark` ([full report in `docs/BENCHMARKS.md`](docs/BENCHMARKS.md)):

| Workload | Throughput (ops/s) | p50 (ms) | p95 (ms) |
| :--- | ---: | ---: | ---: |
| Short Chat Round-Trip (Sanitize + AES-256-GCM + Rehydrate) | 10,633 | 0.0733 | 0.1654 |
| 4KB EU/RO JSON Invoice Deep Redaction (Sanitize + Audit) | 1,668 | 0.5367 | 0.8873 |
| Multilingual Injection Scan + Sandwich Wrap | 113,121 | 0.0071 | 0.0165 |
| Spend Circuit Breaker Evaluation | 954,563 | 0.0009 | 0.0010 |
| ReDoS Pathological String Guard (8KB Noisy Input) | 998 | 0.9208 | 1.3606 |

Adversarial accuracy across the 35-prompt GuardJail benchmark corpus: **20/20 malicious recall (100.0%)**, **0/15 false positives (0.0% FPR)**, **100.0% precision**.

---

## Installation

### Community Nodes (Recommended)
1. In your n8n instance, navigate to **Settings > Community Nodes**.
2. Select **Install a community node**.
3. Enter `n8n-nodes-guardrails` and confirm installation.

### Manual Installation (Self-Hosted / Docker)
Inside your n8n custom directory (usually `~/.n8n/custom`):
```bash
npm install n8n-nodes-guardrails
```
Restart your n8n container to register the node.

---

## Operations Reference

### 1. Mask PII & Check Safety (`sanitize`)
Processes incoming text strings or nested JSON structures before they reach model nodes.

- Input Source: Text string or full JSON object / array.
- Masking Strategies:
  - Synthetic Tokens (`tokens`): Generates reversible placeholders.
  - Redaction (`redaction`): Replaces entities with static labels like `[REDACTED_EMAIL]`.
  - Partial Mask (`partial`): Preserves outer characters for human verification (e.g. `jo***n@domain.com`).
  - Salted Hash (`hash`): Produces consistent SHA-256 digests for analytics.
- Token Formats: Mustache (`{{EMAIL_1}}`), XML Tag (`<PII_EMAIL_1/>`), or Bracket (`[PII_EMAIL_1]`).
- Checksum Validators: Luhn Mod 10 credit cards, ISO 7064 Mod 97 IBANs, Romanian CNP (`RO_CNP`), and US SSN (`US_SSN`).
- Advanced Privacy Controls: Deterministic tokenization, allowlists, wildcard JSON path filtering (`includePaths` / `excludePaths`), `patternPacks` (`eu_invoice`, `dev_secrets`), optional `ttlSeconds`, and ephemeral canary injection.
- Output Routing: Output 0 (Safe Output) and Output 1 (Blocked / Alert).

### 2. Rehydrate PII (`rehydrate`)
Restores synthetic placeholders in model responses back to their original values via AES-256-GCM decryption (`v1.<iv>.<tag>.<ciphertext>` or key-rotated `v2.<keyId>.<iv>.<tag>.<ciphertext>`). Supports streaming chunk rehydration (`createRehydrateStream`), optional `enforceTtl` / `maxAgeSeconds` validation, outbound egress PII scanning (`scanOutputForNewPii`), and routes canary or egress leaks to Output 1.

### 3. Scan Prompt Injection (`injection_check`)
Standalone injection scanner with Low (0.8), Medium (0.5), and High (0.3) sensitivity thresholds, NFKD diacritic stripping, leetspeak normalization, base64 payload inspection, markdown image exfiltration defense, and multilingual rules (EN, RO, ES, FR, DE, IT, PT).

### 4. Enforce Cost & Loop Limit (`circuit_breaker`)
Monitors token spend, prompt caching, reasoning tokens, and agent loop depths across OpenAI, Anthropic, Google Gemini, DeepSeek, and custom pricing tiers.

### 5. Audit PII & Compliance Report (`audit`)
Inspects inbound text or structured JSON payloads and compiles GDPR risk classification (`NONE`, `LOW`, `MEDIUM`, `HIGH`), PCI-DSS impact flags, and safe preview masks without modifying payload data.

### 6. Defensive Prompt Wrapper (`wrap_prompt`)
Wraps untrusted user submissions in XML, Markdown, or JSON schema boundaries with escaping and sandwich defense instructions.

---

## Example Architecture

```
Inbound Webhook / Chat
          │
          ▼
┌─────────────────────────────────────────┐
│ AI Guardrails (Sanitize)                │
│ - Masks PII to {{TOKEN_N}}              │
│ - Evaluates prompt injection risk       │
│ - Injects ephemeral canary token        │
│ - Encrypts map with AES-256-GCM         │
└─────────────────────────────────────────┘
          │
          ├── Safe ─────────────► [ OpenAI / Claude Model Node ]
          │                                     │
          │                                     ▼
          │                            [ Output with Tokens ]
          │                                     │
          │                                     ▼
          │                       ┌───────────────────────────┐
          │                       │ AI Guardrails (Rehydrate) │
          │                       │ - Restores real values    │
          │                       │ - Verifies zero leaks     │
          │                       └───────────────────────────┘
          │                                     │
          │                                     ▼
          │                              Clean Response
          │
          └── Blocked / Alert ──► [ Security Log / Slack Node ]
```

An importable n8n workflow file is available in [`workflows/guardrails_example.json`](workflows/guardrails_example.json).

---

## Development, Testing & Local Playground

```bash
# Install core dependencies and run 78 Vitest unit & integration tests
npm install
npm test

# Typecheck and build core n8n node bundle
npm run typecheck && npm run build

# Run 1,000-payload performance benchmarks (updates docs/BENCHMARKS.md)
npm run benchmark

# Run the interactive Next.js playground locally
npm --prefix apps/playground install
npm --prefix apps/playground run dev
```

---

## Documentation

- [Performance Benchmarks](docs/BENCHMARKS.md)
- [Internal Architecture](docs/ARCHITECTURE.md)
- [Security Model & Disclosure](docs/SECURITY.md)
- [Sample Workflows](docs/SAMPLE_WORKFLOWS.md)

---

## License

MIT (c) 2026 Alexandr Motologa
