import { NextResponse } from 'next/server';

export const MAX_BODY_BYTES = 16 * 1024; // 16 KB strict free-tier payload ceiling

export async function parseGuardedJson<T>(
  req: Request,
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_BODY_BYTES) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: `Payload exceeds 16 KB limit (${declaredBytes} bytes).` },
          { status: 413 },
        ),
      };
    }
  }

  let rawText = '';
  try {
    rawText = await req.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unable to read request body.' }, { status: 400 }),
    };
  }

  const actualBytes = Buffer.byteLength(rawText, 'utf8');
  if (actualBytes > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Payload exceeds 16 KB limit (${actualBytes} bytes).` },
        { status: 413 },
      ),
    };
  }

  try {
    const parsed = (rawText.trim() ? JSON.parse(rawText) : {}) as T;
    return { ok: true, data: parsed };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Malformed JSON body.' }, { status: 400 }),
    };
  }
}

export function roundMs(startMs: number): number {
  return Number((performance.now() - startMs).toFixed(3));
}
