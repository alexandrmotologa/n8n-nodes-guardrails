# Security Policy

## Supported Versions

Security updates are provided for the following releases:

| Version | Supported          |
| ------- | ------------------ |
| 1.x     | Yes                |

---

## Threat Model and Security Considerations

### 1. Inbound PII Masking
The node strips sensitive identifiers (payment cards, IBANs, national IDs, emails, phones, and API keys for OpenAI, Anthropic, Google Gemini, Stripe, AWS, and GitHub) before data reaches third-party LLM providers. Guardrails should operate as one layer in a defense-in-depth architecture with TLS enforced on all webhook endpoints and downstream connectors.

### 2. Vault Token Confidentiality & Expiration
The `piiVault` string contains authenticated AES-256-GCM entity mappings (`v1.<iv>.<tag>.<ciphertext>`). While GCM protects contents against unauthorized decryption and tampering, do not log vault strings to public observability systems. For regulated workloads (GDPR, HIPAA, PCI-DSS), provide a strong `vaultSecret` passphrase and configure `ttlSeconds` / `maxAgeSeconds` to bound vault lifetimes.

### 3. Prompt Injection Defense
Heuristic injection scanning detects adversarial patterns, jailbreak personas, delimiter breakouts, base64 payloads, and multilingual overrides across English, Romanian, Spanish, French, German, Italian, and Portuguese. For high-privilege tool calls, pair automated guardrails with human-in-the-loop approvals.

### 4. Interactive Playground Guardrails
- All `/api/guardrails/*` Node.js serverless endpoints enforce a hard `16 KB` (`16,384` bytes) request body limit (`413 Payload Too Large`) to prevent memory or compute abuse.
- Core playground demos run 100% locally without external LLM API keys or server-side key storage.
- The optional Client-Only BYOK OpenAI integration sends requests directly from the visitor's browser to OpenAI without transmitting API keys to playground serverless routes.

---

## Reporting a Vulnerability

If you discover a security vulnerability within `n8n-nodes-guardrails`:
1. Do not open a public issue on GitHub.
2. Email the maintainer directly at `security@motologa.com` or open a private security advisory through GitHub.
3. Include details of the vulnerability, reproduction steps, and impact assessment.

Security reports receive an initial response within 48 hours, followed by coordinated disclosure once a patch is released.
