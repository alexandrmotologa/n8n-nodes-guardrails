import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = `${url.protocol}//${url.host}`;

  return NextResponse.json({
    openapi: '3.1.0',
    info: {
      title: 'n8n-nodes-guardrails Serverless API',
      version: '1.2.0',
      description:
        'Node.js REST endpoints powered by the pure TypeScript engine of n8n-nodes-guardrails. Enforces a 16 KB request body ceiling across all routes.',
    },
    servers: [{ url: origin }],
    paths: {
      '/api/guardrails/health': {
        get: {
          summary: 'Verify Node.js runtime and AES-256-GCM vault health',
          responses: { '200': { description: 'Engine status and crypto check' } },
        },
      },
      '/api/guardrails/sanitize': {
        post: {
          summary: 'Mask PII/secrets and generate AES-256-GCM vault token',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    text: { type: 'string' },
                    payload: { type: 'object' },
                    strategy: { type: 'string', enum: ['tokens', 'redaction', 'partial', 'hash'] },
                    tokenFormat: { type: 'string', enum: ['mustache', 'xml', 'bracket'] },
                    deterministicTokens: { type: 'boolean' },
                    injectCanary: { type: 'boolean' },
                    ttlSeconds: { type: 'number' },
                    keyId: { type: 'string' },
                    patternPacks: {
                      type: 'array',
                      items: { type: 'string', enum: ['eu_invoice', 'dev_secrets', 'high_entropy'] },
                    },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Masked output and encrypted vault token' },
            '413': { description: 'Payload exceeds 16 KB ceiling' },
          },
        },
      },
      '/api/guardrails/rehydrate': {
        post: {
          summary: 'Restore masked tokens using AES-256-GCM vault and check canary/egress leaks',
          responses: {
            '200': { description: 'Restored text/JSON and leak flags' },
            '422': { description: 'GCM authentication failure or expired vault' },
          },
        },
      },
      '/api/guardrails/scan-injection': {
        post: {
          summary: 'Scan text or JSON for multilingual prompt injection and generate sandwich framing',
          responses: { '200': { description: 'Risk score, matched vectors, and wrapped prompt' } },
        },
      },
      '/api/guardrails/audit': {
        post: {
          summary: 'Compile non-mutating GDPR and PCI-DSS compliance report',
          responses: { '200': { description: 'Compliance score, risk tier, and remediation tips' } },
        },
      },
      '/api/guardrails/simulate-spend': {
        post: {
          summary: 'Simulate multi-step agent token loop against circuit breaker limits',
          responses: { '200': { description: 'Step timeline, trip point, and USD saved' } },
        },
      },
      '/api/guardrails/batch': {
        post: {
          summary: 'Sanitize and injection-scan up to 25 items in a single request',
          responses: { '200': { description: 'Per-item results and aggregate counts' } },
        },
      },
      '/api/guardrails/benchmark': {
        post: {
          summary: 'Run live Node.js p50/p95/p99 latency benchmark on the serverless runtime',
          responses: { '200': { description: 'Latency percentile metrics across 4 suites' } },
        },
      },
    },
  });
}
