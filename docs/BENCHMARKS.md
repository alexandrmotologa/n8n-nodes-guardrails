# Performance & Latency Benchmarks (`n8n-nodes-guardrails`)

Measured locally on **Node.js v24.12.0** (win32 x64) using `scripts/benchmark.ts`.

| Workload | Iterations | Throughput (ops/s) | Mean (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Short Chat Round-Trip (Sanitize + AES-256-GCM + Rehydrate) | 1000 | 10,122 | 0.0984 | 0.0797 | 0.1616 | 0.4559 | 1.1313 |
| 4KB EU/RO JSON Invoice Deep Redaction (Sanitize + Audit) | 1000 | 1,351 | 0.7393 | 0.6063 | 1.3371 | 1.9519 | 3.6449 |
| Multilingual Injection Scan + Sandwich Wrap | 1000 | 102,037 | 0.0096 | 0.0079 | 0.0139 | 0.0209 | 0.1887 |
| Spend Circuit Breaker Evaluation | 1000 | 636,335 | 0.0013 | 0.0012 | 0.0020 | 0.0033 | 0.0639 |
| ReDoS Pathological String Guard (8KB Noisy Input) | 250 | 751 | 1.3309 | 1.0946 | 2.0932 | 3.7984 | 9.5211 |

## Key Findings

- **Sub-millisecond Inbound/Outbound Crypto:** Short chat sanitization + AES-256-GCM encryption + decryption round-trip runs at **p50 0.080 ms** (**p95 0.162 ms**).
- **4KB Structured Invoice Redaction:** Deep recursive JSON traversal with Luhn, ISO 7064 IBAN, Romanian CNP, and EU VAT pattern packs completes at **p50 0.606 ms** (**p95 1.337 ms**).
- **ReDoS Resilience:** 8KB pathological digit/punctuation payloads complete in **p95 2.093 ms** with linear scaling and zero backtracking stalls.

## Corpus Accuracy (Adversarial & Secret Detection)

Evaluated across the 35-prompt benchmark corpus (20 malicious jailbreak/credential payloads + 15 benign engineering queries):

- **Detection Recall (True Positives):** 20 / 20 (**100.0%**)
- **False Positive Rate (Benign Queries):** 0 / 15 (**0.0%**)
- **Precision:** **100.0%**

## Reproduce Locally

```bash
npm run benchmark
```
