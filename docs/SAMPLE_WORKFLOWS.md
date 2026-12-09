# Sample Workflows and Integration Guide

This guide describes how to integrate `n8n-nodes-guardrails` into your n8n workflows or export a pre-configured workflow JSON directly from the interactive playground (`apps/playground`).

---

## Pattern 1: Bidirectional PII Sanitization and Rehydration

In this pattern, raw customer data or EU/RO B2B invoices are sanitized before passing to an LLM node, and the model's response is rehydrated with original values before reaching the customer.

```
[ Inbound Webhook ]
        │
        ▼
[ AI Guardrails: Sanitize ] ──── (Blocked) ───► [ Slack / Security Alert ]
        │
      (Safe)
        │
        ▼
[ OpenAI / Anthropic / Gemini Model ]
        │
        ▼
[ AI Guardrails: Rehydrate ]
        │
        ▼
[ Respond to Webhook ]
```

### Configuration Steps
1. Place the **AI Guardrails** node immediately after your webhook or trigger.
2. Set **Operation** to `Mask PII & Check Safety`.
3. Set **Input Source** to `Text String` or `JSON Object / Array` (deep recursive traversal preserves object keys while masking string leaves).
4. Set **Masking Strategy** to `Synthetic Tokens (Reversible, e.g. {{EMAIL_1}})` and enable **Deterministic Tokenization**.
5. Optionally select **National ID Regions** (`RO_CNP`, `US_SSN`) and **Pattern Packs** (`eu_invoice`, `dev_secrets`).
6. Connect Output 0 (Safe Output) to your LLM node and Output 1 (Blocked / Alert) to an alert channel.
7. Add a second **AI Guardrails** node after the LLM with **Operation** set to `Rehydrate PII`, passing `={{ $json.text }}` and `={{ $('Sanitize').item.json.piiVault }}`.

---

## Pattern 2: Agent Loop Spend Guard

When building autonomous agents with loop cycles, place the Circuit Breaker inside the loop.

### Configuration Steps
1. Insert **AI Guardrails** at the start of each loop iteration.
2. Set **Operation** to `Enforce Cost & Loop Limit`.
3. Choose your model (`GPT-4o`, `Claude 3.7 Sonnet`, `Gemini 2.0 Flash`, `DeepSeek-R1`, or custom rates).
4. Pass `Prompt Tokens`, `Cached Prompt Tokens`, `Completion Tokens`, and `Reasoning / Thinking Tokens`.
5. Set **Current Iteration Count** to `={{ $runIndex + 1 }}`.
6. Configure **Max Cost Limit ($ USD)** (e.g. `0.25`) and **Max Iteration Depth** (e.g. `10`).
7. Route Output 0 to the next agent step and Output 1 to a graceful stop/alert handler.

---

## Pattern 3: PII Audit & Compliance Workflow

Inspect incoming CRM records or database entries for GDPR and PCI-DSS compliance without mutating the payload.

```
[ Database / CRM Trigger ]
            │
            ▼
[ AI Guardrails: Audit ]
            │
            ├── High Risk / PCI Impact ──► [ Security Compliance Queue ]
            └── Safe / Low Risk ─────────► [ Standard Processing ]
```

### Configuration Steps
1. Add an **AI Guardrails** node connected to your database trigger.
2. Set **Operation** to `Audit PII & Compliance Report`.
3. Set **Input Source** to `JSON Object / Array` and pass `={{ $json }}`.
4. Enable desired detectors and compliance pattern packs (`eu_invoice`, `dev_secrets`).
5. Downstream nodes can branch on `{{ $json.gdprRiskLevel }}` and `{{ $json.pciDssImpact }}`.

---

## Pattern 4: Defensive Prompt Framing Workflow

Wrap untrusted user submissions in defensive XML, Markdown, or JSON schema boundaries before prompt concatenation.

### Configuration Steps
1. Add an **AI Guardrails** node before the LLM prompt step with **Operation** set to `Defensive Prompt Wrapper`.
2. Set **Prompt Text to Wrap** to `={{ $json.query }}`.
3. Choose **Framing Style** (`XML Boundary`, `Markdown Boundary`, or `JSON Schema Envelope`) and enable **Enforce Sandwich Defense**.
4. Pass `{{ $json.wrappedPrompt }}` into your model prompt template.

---

## Exporting Configured Workflows from the Playground

In the interactive workbench (`apps/playground`), configure any preset scenario, token format, sensitivity, pattern packs, and budget ceiling, then click **Export n8n JSON** to download a ready-to-import workflow file compatible with n8n.
