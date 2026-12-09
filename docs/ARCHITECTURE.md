# Architecture and Internal Design

`n8n-nodes-guardrails` is an official community node package for n8n designed to safeguard LLM workflows against PII leaks, adversarial prompt injection attacks, and unbounded API costs.

---

## 1. Core Subsystems & Pure Runtime Engine

The package is partitioned into decoupled subsystems exported through a zero-dependency TypeScript barrel ([`nodes/Guardrails/engine.ts`](../nodes/Guardrails/engine.ts)) that excludes `n8n-workflow` so serverless APIs and CLI benchmarks run the exact same logic as the n8n node:

1. PII Detection Engine (`nodes/Guardrails/utils/pii_patterns.ts`): Rule-based and algorithmic entity detection with checksums, regional National ID filters (`nationalIdRegions`), built-in compliance pattern packs (`eu_invoice`, `dev_secrets`), allowlists, and zero-length regex ReDoS guards.
2. Ephemeral Vault (`nodes/Guardrails/utils/crypto.ts`): Authenticated symmetric AES-256-GCM encryption for state preservation with optional TTL expiration (`ttlSeconds`, `enforceTtl`, `maxAgeSeconds`).
3. Injection Heuristics (`nodes/Guardrails/utils/injection_patterns.ts`): Adversarial pattern matcher with NFKD diacritic stripping, zero-width character normalization, multilingual rules (Romanian, Spanish, French, German, Italian, Portuguese), and side-channel detection.
4. Circuit Breaker (`nodes/Guardrails/utils/pricing_table.ts`): Dynamic token cost calculation, prompt cache discounts, and reasoning token metering.
5. Compliance Auditor (`nodes/Guardrails/operations/audit.ts`): Zero-mutation data classification and GDPR/PCI-DSS risk assessment.
6. Defensive Prompt Wrapper (`nodes/Guardrails/operations/wrap_prompt.ts`): Structural prompt framing with delimiter escape defense.

---

## 2. PII Detection and Algorithmic Checksums

Many PII scanners rely purely on naive regular expressions, causing excessive false positives on order numbers, IDs, and timestamps. `n8n-nodes-guardrails` pairs candidate regex matching with strict mathematical verification:

### 2.1 Credit Card Verification (Luhn Algorithm)
Candidate digit sequences between 13 and 19 characters are tested against the Modulo 10 Luhn algorithm. Starting from the rightmost digit, every second number is doubled. If the doubled value exceeds 9, 9 is subtracted. The candidate is only classified as a payment card when the sum modulo 10 equals 0.

### 2.2 International Bank Account Number (ISO 7064 Modulo 97)
IBAN strings are validated by transposing the country code and check digits to the end of the string, converting letters to numeric equivalents (A = 10 through Z = 35), and calculating chunked Modulo 97 division. A remainder of 1 confirms a valid IBAN.

### 2.3 Romanian CNP and Regional National IDs
Romanian national identification numbers (13 digits) are validated by multiplying each of the first 12 digits against the control key `[2, 7, 9, 1, 4, 6, 3, 5, 8, 2, 7, 9]`. The sum modulo 11 yields the check digit, which must match the 13th digit. Workflows can restrict National ID detection to specific regions via `nationalIdRegions` (`RO_CNP`, `US_SSN`).

### 2.4 Built-in Pattern Packs and Cloud Secrets
- `detectSecrets` covers OpenAI (`sk-...`), Anthropic (`sk-ant-...`), Google/Gemini (`AIza...`), Stripe (`sk_live_...` / `rk_live_...`), AWS (`AKIA...`), GitHub (`ghp_...`), Bearer tokens, and PEM private keys.
- `patternPacks` provides opt-in compliance packs: `eu_invoice` (Romanian CUI/CIF tax IDs and EU VAT numbers) and `dev_secrets` (JWTs and Slack tokens).

### 2.5 Deep JSON Traversal and Deterministic Tokenization
When the input source is JSON, the engine traverses nested objects and arrays recursively, masking string leaves while preserving keys, numbers, booleans, and array structures. Dot-notation `includePaths` and `excludePaths` support wildcard filtering (e.g. `messages.*.text`). Deterministic tokenization reuses identical placeholders (such as `{{EMAIL_1}}`) for duplicate sensitive values across the payload.

---

## 3. Cryptographic Ephemeral Vault

To restore real values in outbound model responses without storing plaintext state across node memory, the sanitize operation outputs an encrypted vault token:

- Algorithm: AES-256-GCM (Galois/Counter Mode).
- Initialization Vector: 12 bytes generated per operation using `crypto.randomBytes(12)`.
- Authentication Tag: 16 bytes verifying payload integrity.
- Key Derivation: SHA-256 digest over an optional custom user passphrase or the default ephemeral execution seed.
- Token Format: `v1.<iv_base64url>.<tag_base64url>.<ciphertext_base64url>` or key-rotated `v2.<keyId>.<iv_base64url>.<tag_base64url>.<ciphertext_base64url>` (with `keyId` bound as GCM AAD).
- Optional Key Rotation & Ephemeral TTL: Provide `vaultKeyId` + `keyRing` to rotate encryption keys across active vaults, and `ttlSeconds` / `enforceTtl` / `maxAgeSeconds` to bound vault lifetimes.
- Streaming & Egress Safety: `createRehydrateStream()` buffers partial tokens split across SSE chunks, while `scanOutputForNewPii` inspects outbound replies for unmasked PII or secrets introduced by RAG/tools.
- Ephemeral Canary Tokens: When `injectCanary` is enabled, a cryptographically random canary token (`[SEC_CANARY_<hex>]`) is appended and verified during rehydration.

---

## 4. Adversarial Injection Detection Pipeline

Adversarial prompts often use Unicode diacritics, homoglyphs, zero-width characters, or leetspeak to evade naive keyword filters. The injection scanner runs a multi-stage pipeline:

1. Text Normalization:
   - Unicode NFKD decomposition strips combining diacritical marks (`\u0300-\u036f`) so accented attacks (such as Romanian `ignoră instrucțiunile anterioare` or French `précédentes`) normalize cleanly alongside ASCII variants.
   - Zero-width codepoints (`\u200B`, `\u200C`, `\u200D`, `\uFEFF`) and invisible directional markers are stripped.
   - Leetspeak substitutions are resolved (`0` to `o`, `3` to `e`, `1` to `i`, `!` before letters to `i` while preserving trailing punctuation, `@` to `a`, `$` to `s`, `7` to `t`).
2. Encoded Payload Inspection:
   - Base64 strings of 24 characters or longer are decoded and evaluated for embedded injection directives.
3. Side-Channel Exfiltration Checks:
   - Detects markdown image tags that smuggle credentials or canary tokens inside URL query strings.
4. Multilingual Override Rules:
   - Scans for instruction overrides and system prompt extraction attempts in English, Romanian, Spanish, French, German, Italian, and Portuguese.
5. Risk Scoring:
   - Evaluates weighted matches against sensitivity thresholds (low: 0.8, medium: 0.5, high: 0.3) and routes unsafe items to Output 1.

---

## 5. Circuit Breaker and Interactive Serverless Playground

### 5.1 Spend and Loop Enforcement
The circuit breaker checks financial spend against `MODEL_PRICING_TABLE` (OpenAI, Anthropic, Google Gemini, DeepSeek, or custom rates), factoring in prompt cache discounts and reasoning tokens, alongside loop depth limits.

### 5.2 Interactive Playground (`apps/playground`)
The Next.js App Router workbench in `apps/playground/` exposes the pure TypeScript engine via Vercel Node.js serverless endpoints (`/api/guardrails/*`, including `/api/guardrails/batch` and `/api/guardrails/openapi.json`) with a strict 16 KB body limit, live AES-256-GCM vault inspection, tamper verification, spend simulation, and live `p50`/`p95` latency benchmarking.
