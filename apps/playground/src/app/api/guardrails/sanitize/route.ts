import { NextResponse } from 'next/server';
import {
  sanitize,
  type MaskingStrategy,
  type TokenFormat,
  type CustomPattern,
  type NationalIdRegion,
  type PatternPack,
} from '@/engine/engine';
import { parseGuardedJson, roundMs } from '@/lib/api-guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface SanitizeRequestBody {
  text?: string | Record<string, unknown> | unknown[];
  payload?: string | Record<string, unknown> | unknown[];
  strategy?: MaskingStrategy;
  tokenFormat?: TokenFormat;
  deterministicTokens?: boolean;
  injectCanary?: boolean;
  ttlSeconds?: number;
  keyId?: string;
  secret?: string;
  allowlist?: string[];
  includePaths?: string[];
  excludePaths?: string[];
  customRules?: CustomPattern[];
  nationalIdRegions?: NationalIdRegion[];
  patternPacks?: PatternPack[];
}

export async function POST(req: Request) {
  const parsed = await parseGuardedJson<SanitizeRequestBody>(req);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;
  const targetInput = body.payload !== undefined ? body.payload : body.text;

  if (targetInput === undefined || targetInput === null) {
    return NextResponse.json(
      { error: 'Missing "text" or "payload" field.' },
      { status: 400 },
    );
  }

  const t0 = performance.now();
  const result = sanitize(targetInput, {
    strategy: body.strategy ?? 'tokens',
    tokenFormat: body.tokenFormat ?? 'mustache',
    deterministicTokens: body.deterministicTokens ?? true,
    injectCanary: body.injectCanary ?? false,
    ttlSeconds: body.ttlSeconds,
    vaultKeyId: body.keyId || undefined,
    vaultSecret: body.secret || undefined,
    allowlist: body.allowlist,
    includePaths: body.includePaths,
    excludePaths: body.excludePaths,
    customPatterns: body.customRules,
    nationalIdRegions: body.nationalIdRegions,
    patternPacks: body.patternPacks,
  });
  const elapsedMs = roundMs(t0);

  const vaultParts = result.piiVault.split('.');

  return NextResponse.json({
    maskedText: result.sanitizedText,
    maskedJson: result.sanitizedJson,
    vaultToken: result.piiVault,
    vaultBreakdown: {
      version: vaultParts[0] ?? 'v1',
      iv: vaultParts[1] ?? '',
      authTag: vaultParts[2] ?? '',
      ciphertext: vaultParts[3] ?? '',
    },
    detectedPiiCount: result.detectedPiiCount,
    entitiesFound: result.entities.map((e) => ({
      type: e.customLabel || e.type,
      originalPreview:
        e.original.length > 8
          ? `${e.original.slice(0, 3)}...${e.original.slice(-3)}`
          : '***',
      startIndex: e.startIndex,
      endIndex: e.endIndex,
      confidence: e.confidence,
    })),
    canaryToken: result.canaryToken,
    elapsedMs,
  });
}
