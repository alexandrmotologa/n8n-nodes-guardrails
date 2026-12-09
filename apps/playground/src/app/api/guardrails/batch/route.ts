import { NextResponse } from 'next/server';
import {
  sanitize,
  checkInjection,
  type MaskingStrategy,
  type TokenFormat,
  type InjectionSensitivity,
  type PatternPack,
  type NationalIdRegion,
} from '@/engine/engine';
import { parseGuardedJson, roundMs } from '@/lib/api-guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface BatchRequestBody {
  items?: Array<string | Record<string, unknown>>;
  strategy?: MaskingStrategy;
  tokenFormat?: TokenFormat;
  deterministicTokens?: boolean;
  sensitivity?: InjectionSensitivity;
  patternPacks?: PatternPack[];
  nationalIdRegions?: NationalIdRegion[];
  secret?: string;
  keyId?: string;
}

export async function POST(req: Request) {
  const parsed = await parseGuardedJson<BatchRequestBody>(req);
  if (!parsed.ok) return parsed.response;

  const {
    items,
    strategy = 'tokens',
    tokenFormat = 'mustache',
    deterministicTokens = true,
    sensitivity = 'medium',
    patternPacks,
    nationalIdRegions,
    secret,
    keyId,
  } = parsed.data;

  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json(
      { error: '"items" must be a non-empty array (max 25 items per request).' },
      { status: 400 },
    );
  }

  if (items.length > 25) {
    return NextResponse.json(
      { error: `Batch exceeds 25-item ceiling (${items.length} items provided).` },
      { status: 400 },
    );
  }

  const t0 = performance.now();
  const results = items.map((item, index) => {
    const inj = checkInjection(item, { sensitivity });
    const san = sanitize(item, {
      strategy,
      tokenFormat,
      deterministicTokens,
      patternPacks,
      nationalIdRegions,
      vaultSecret: secret || undefined,
      vaultKeyId: keyId || undefined,
    });

    return {
      index,
      blocked: inj.isUnsafe,
      riskScore: inj.riskScore,
      category: inj.category ?? null,
      detectedPiiCount: san.detectedPiiCount,
      maskedText: san.sanitizedText,
      maskedJson: san.sanitizedJson,
      vaultToken: san.piiVault,
    };
  });

  return NextResponse.json({
    processedCount: results.length,
    blockedCount: results.filter((r) => r.blocked).length,
    totalEntitiesMasked: results.reduce((sum, r) => sum + r.detectedPiiCount, 0),
    results,
    elapsedMs: roundMs(t0),
  });
}
