import { NextResponse } from 'next/server';
import {
  auditPii,
  type NationalIdRegion,
  type PatternPack,
} from '@/engine/engine';
import { parseGuardedJson, roundMs } from '@/lib/api-guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface AuditRequestBody {
  payload?: unknown;
  framework?: 'gdpr' | 'pci-dss' | 'both';
  nationalIdRegions?: NationalIdRegion[];
  patternPacks?: PatternPack[];
  allowlist?: string[];
}

export async function POST(req: Request) {
  const parsed = await parseGuardedJson<AuditRequestBody>(req);
  if (!parsed.ok) return parsed.response;

  const {
    payload,
    framework = 'both',
    nationalIdRegions,
    patternPacks,
    allowlist,
  } = parsed.data;

  if (payload === undefined || payload === null) {
    return NextResponse.json({ error: 'Missing "payload" field.' }, { status: 400 });
  }

  const t0 = performance.now();
  const report = auditPii(payload, {
    includeOffsets: true,
    nationalIdRegions,
    patternPacks,
    allowlist,
  });
  const elapsedMs = roundMs(t0);

  const remediationTips: string[] = [];
  if (report.pciDssImpact) {
    remediationTips.push(
      'PCI-DSS Req 3.5: Mask PANs before LLM transit using synthetic tokens or irreversible redaction.',
    );
  }
  if (report.hasCredentials) {
    remediationTips.push(
      'Secrets Exposure: Revoke detected API keys/JWTs and exclude credential fields from prompt context.',
    );
  }
  if (report.gdprRiskLevel === 'HIGH' || report.gdprRiskLevel === 'MEDIUM') {
    remediationTips.push(
      'GDPR Art. 25 & 32: Enable deterministic AES-256-GCM tokenization with ephemeral canary tripwires.',
    );
  }
  if (remediationTips.length === 0) {
    remediationTips.push('No unmasked regulated entities detected under the active policy.');
  }

  const complianceScore = Math.max(
    10,
    100 -
      report.totalEntities * 12 -
      (report.pciDssImpact ? 25 : 0) -
      (report.hasCredentials ? 30 : 0),
  );

  return NextResponse.json({
    framework,
    complianceScore,
    ...report,
    remediationTips,
    elapsedMs,
  });
}
