# Performance & Latency Benchmarks (`n8n-nodes-guardrails`)

Measured locally on **Node.js v24.12.0** (win32 x64) using `scripts/benchmark.ts`.

| Workload | Iterations | Throughput (ops/s) | Mean (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Short Chat Round-Trip (Sanitize + AES-256-GCM + Rehydrate) | 1000 | 11,678 | 0.0853 | 0.0702 | 0.1419 | 0.4283 | 0.7271 |
| 4KB EU/RO JSON Invoice Deep Redaction (Sanitize + Audit) | 1000 | 1,427 | 0.7002 | 0.5899 | 1.2329 | 1.7235 | 5.4958 |
| Multilingual Injection Scan + Sandwich Wrap | 1000 | 121,390 | 0.0081 | 0.0069 | 0.0113 | 0.0222 | 0.1903 |
| Spend Circuit Breaker Evaluation | 1000 | 916,674 | 0.0010 | 0.0009 | 0.0010 | 0.0021 | 0.0249 |
| ReDoS Pathological String Guard (8KB Noisy Input) | 250 | 1,024 | 0.9763 | 0.9061 | 1.2294 | 1.6471 | 2.0278 |

## Key Findings

- **Sub-millisecond Inbound/Outbound Crypto:** Short chat sanitization + AES-256-GCM encryption + decryption round-trip runs at **p50 0.070 ms** (**p95 0.142 ms**).
- **4KB Structured Invoice Redaction:** Deep recursive JSON traversal with Luhn, ISO 7064 IBAN, Romanian CNP, and EU VAT pattern packs completes at **p50 0.590 ms** (**p95 1.233 ms**).
- **ReDoS Resilience:** 8KB pathological digit/punctuation payloads complete in **p95 1.229 ms** with linear scaling and zero backtracking stalls.

## Reproduce Locally

```bash
npm run benchmark
```
