import { NextResponse } from 'next/server';
import { rehydrate, decryptVault } from '@/engine/engine';
import { parseGuardedJson, roundMs } from '@/lib/api-guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RehydrateRequestBody {
  llmOutput?: string | Record<string, unknown> | unknown[];
  vaultToken?: string;
  secret?: string;
}

export async function POST(req: Request) {
  const parsed = await parseGuardedJson<RehydrateRequestBody>(req);
  if (!parsed.ok) return parsed.response;

  const { llmOutput, vaultToken, secret } = parsed.data;
  if (llmOutput === undefined || llmOutput === null || !vaultToken) {
    return NextResponse.json(
      { error: 'Both "llmOutput" and "vaultToken" are required.' },
      { status: 400 },
    );
  }

  const t0 = performance.now();
  try {
    const vaultPayload = decryptVault(vaultToken, secret || undefined);
    const result = rehydrate(llmOutput, vaultToken, {
      vaultSecret: secret || undefined,
    });
    const elapsedMs = roundMs(t0);

    return NextResponse.json({
      restoredText: result.restoredText,
      restoredJson: result.restoredJson,
      restoredCount: result.restoredCount,
      canaryTriggered: Boolean(result.canaryLeaked),
      vaultMetadata: {
        version: vaultPayload.version,
        createdAt: vaultPayload.createdAt,
        tokenCount: Object.keys(vaultPayload.mapping).length,
        hasCanary: Boolean(vaultPayload.canaryToken),
      },
      elapsedMs,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: (err as Error).message,
        authFailed: true,
        elapsedMs: roundMs(t0),
      },
      { status: 422 },
    );
  }
}
