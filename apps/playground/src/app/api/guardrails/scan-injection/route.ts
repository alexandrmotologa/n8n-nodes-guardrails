import { NextResponse } from 'next/server';
import {
  checkInjection,
  wrapPrompt,
  type InjectionSensitivity,
  type FramingStyle,
} from '@/engine/engine';
import { parseGuardedJson, roundMs } from '@/lib/api-guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface ScanInjectionRequestBody {
  text?: string | Record<string, unknown> | unknown[];
  strictMode?: boolean;
  sensitivity?: InjectionSensitivity;
  framingStyle?: FramingStyle;
  enforceSandwichDefense?: boolean;
}

export async function POST(req: Request) {
  const parsed = await parseGuardedJson<ScanInjectionRequestBody>(req);
  if (!parsed.ok) return parsed.response;

  const {
    text,
    strictMode,
    sensitivity,
    framingStyle = 'xml_boundary',
    enforceSandwichDefense = true,
  } = parsed.data;

  if (text === undefined || text === null) {
    return NextResponse.json({ error: 'Missing "text" field.' }, { status: 400 });
  }

  const chosenSensitivity: InjectionSensitivity =
    sensitivity ?? (strictMode ? 'high' : 'medium');

  const t0 = performance.now();
  const scan = checkInjection(text, { sensitivity: chosenSensitivity });
  const stringToWrap = typeof text === 'string' ? text : JSON.stringify(text, null, 2);
  const wrapped = wrapPrompt(stringToWrap, {
    framingStyle,
    enforceSandwichDefense,
  });
  const elapsedMs = roundMs(t0);

  return NextResponse.json({
    riskScore: scan.riskScore,
    blocked: scan.isUnsafe,
    category: scan.category ?? null,
    reason: scan.reason ?? null,
    matchedVectors: scan.matchedRules,
    wrappedPrompt: wrapped.wrappedPrompt,
    framingStyle: wrapped.framingStyle,
    sensitivity: chosenSensitivity,
    elapsedMs,
  });
}
