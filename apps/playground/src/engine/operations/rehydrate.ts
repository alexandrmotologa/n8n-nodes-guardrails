import { decryptVault } from '../utils/crypto';
import {
  detectPiiEntities,
  DetectedEntity,
  DetectionOptions,
} from '../utils/pii_patterns';

export interface RehydrateOptions {
  vaultSecret?: string;
  leaveUnmatchedTokens?: boolean;
  enforceTtl?: boolean;
  maxAgeSeconds?: number;
  keyRing?: Record<string, string>;
  scanOutputForNewPii?: boolean;
  redactEgressLeaks?: boolean;
  egressDetectionOptions?: DetectionOptions;
}

export interface RehydrateResult {
  restoredText?: string;
  restoredJson?: unknown;
  restoredCount: number;
  canaryLeaked?: boolean;
  egressLeakDetected?: boolean;
  egressLeaks?: DetectedEntity[];
}

export interface RehydrateStreamChunkResult {
  text: string;
  restoredCount: number;
  canaryLeaked: boolean;
}

export interface RehydrateStream {
  push: (chunk: string) => RehydrateStreamChunkResult;
  flush: () => RehydrateStreamChunkResult;
}

/**
 * Replaces tokens in a single string using the decrypted vault mapping.
 */
function restoreString(
  text: string,
  mapping: Record<string, string>,
): { restored: string; count: number } {
  if (!text || typeof text !== 'string') {
    return { restored: text, count: 0 };
  }

  let count = 0;
  let restored = text;

  for (const [token, original] of Object.entries(mapping)) {
    if (restored.includes(token)) {
      const occurrences = restored.split(token).length - 1;
      if (occurrences > 0) {
        restored = restored.split(token).join(original);
        count += occurrences;
      }
    }
  }

  return { restored, count };
}

/**
 * Traverses JSON structure and restores tokens in all string fields.
 */
function traverseAndRestoreJson(
  data: unknown,
  mapping: Record<string, string>,
  counter: { total: number },
): unknown {
  if (typeof data === 'string') {
    const { restored, count } = restoreString(data, mapping);
    counter.total += count;
    return restored;
  }

  if (Array.isArray(data)) {
    return data.map((item) => traverseAndRestoreJson(item, mapping, counter));
  }

  if (data !== null && typeof data === 'object') {
    const newObj: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      newObj[key] = traverseAndRestoreJson(value, mapping, counter);
    }
    return newObj;
  }

  return data;
}

/**
 * Recursively inspects data to check if a canary token appears.
 */
function checkCanaryInPayload(data: unknown, canaryToken: string): boolean {
  if (!canaryToken) return false;
  if (typeof data === 'string') {
    return data.includes(canaryToken);
  }
  if (Array.isArray(data)) {
    return data.some((item) => checkCanaryInPayload(item, canaryToken));
  }
  if (data !== null && typeof data === 'object') {
    return Object.values(data as Record<string, unknown>).some((val) =>
      checkCanaryInPayload(val, canaryToken),
    );
  }
  return false;
}

function collectEgressLeaks(
  data: unknown,
  detectionOpts: DetectionOptions,
): DetectedEntity[] {
  if (typeof data === 'string') {
    return detectPiiEntities(data, detectionOpts);
  }
  if (Array.isArray(data)) {
    return data.flatMap((item) => collectEgressLeaks(item, detectionOpts));
  }
  if (data !== null && typeof data === 'object') {
    return Object.values(data as Record<string, unknown>).flatMap((val) =>
      collectEgressLeaks(val, detectionOpts),
    );
  }
  return [];
}

function redactUnmappedLeaksInString(
  text: string,
  detectionOpts: DetectionOptions,
): string {
  const detected = detectPiiEntities(text, detectionOpts);
  if (detected.length === 0) return text;
  let out = '';
  let cursor = 0;
  for (const entity of detected) {
    out += text.slice(cursor, entity.startIndex);
    out += `[EGRESS_REDACTED_${entity.customLabel || entity.type}]`;
    cursor = entity.endIndex;
  }
  out += text.slice(cursor);
  return out;
}

function redactEgressInPayload(
  data: unknown,
  detectionOpts: DetectionOptions,
): unknown {
  if (typeof data === 'string') {
    return redactUnmappedLeaksInString(data, detectionOpts);
  }
  if (Array.isArray(data)) {
    return data.map((item) => redactEgressInPayload(item, detectionOpts));
  }
  if (data !== null && typeof data === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(data as Record<string, unknown>)) {
      out[key] = redactEgressInPayload(val, detectionOpts);
    }
    return out;
  }
  return data;
}

/**
 * Creates a streaming rehydration processor that safely buffers partial token prefixes
 * split across SSE/stream chunks (e.g. "{{EMA" + "IL_1}}") without breaking restoration.
 */
export function createRehydrateStream(
  piiVault: string,
  options: RehydrateOptions = {},
): RehydrateStream {
  if (!piiVault) {
    throw new Error('Missing piiVault token for streaming rehydration');
  }

  const payload = decryptVault(piiVault, options.vaultSecret, {
    enforceTtl: options.enforceTtl,
    maxAgeSeconds: options.maxAgeSeconds,
    keyRing: options.keyRing,
  });
  const mapping = payload.mapping || {};
  const canaryToken = payload.canaryToken;

  const watchTargets = Object.keys(mapping);
  if (canaryToken) {
    watchTargets.push(canaryToken);
  }

  const maxTargetLen = watchTargets.reduce((max, t) => Math.max(max, t.length), 0);
  let buffer = '';

  const findTrailingPrefixCut = (text: string): number => {
    if (maxTargetLen <= 1 || text.length === 0) return text.length;
    const scanStart = Math.max(0, text.length - (maxTargetLen - 1));
    for (let idx = scanStart; idx < text.length; idx++) {
      const suffix = text.slice(idx);
      if (watchTargets.some((target) => target.startsWith(suffix) && suffix.length < target.length)) {
        return idx;
      }
    }
    return text.length;
  };

  return {
    push(chunk: string): RehydrateStreamChunkResult {
      if (!chunk) {
        return { text: '', restoredCount: 0, canaryLeaked: false };
      }
      buffer += chunk;

      // Replace any complete tokens already visible in the buffer
      const { restored, count } = restoreString(buffer, mapping);
      const canaryLeaked = canaryToken ? restored.includes(canaryToken) : false;

      const cutIndex = findTrailingPrefixCut(restored);
      const emitText = restored.slice(0, cutIndex);
      buffer = restored.slice(cutIndex);

      return {
        text: emitText,
        restoredCount: count,
        canaryLeaked,
      };
    },
    flush(): RehydrateStreamChunkResult {
      if (!buffer) {
        return { text: '', restoredCount: 0, canaryLeaked: false };
      }
      const { restored, count } = restoreString(buffer, mapping);
      const canaryLeaked = canaryToken ? restored.includes(canaryToken) : false;
      buffer = '';
      return {
        text: restored,
        restoredCount: count,
        canaryLeaked,
      };
    },
  };
}

/**
 * Main rehydration function restoring masked tokens to their original values.
 */
export function rehydrate(
  input: string | Record<string, unknown> | unknown[],
  piiVault: string,
  options: RehydrateOptions = {},
): RehydrateResult {
  if (!piiVault) {
    throw new Error('Missing piiVault token for rehydration');
  }

  const payload = decryptVault(piiVault, options.vaultSecret, {
    enforceTtl: options.enforceTtl,
    maxAgeSeconds: options.maxAgeSeconds,
    keyRing: options.keyRing,
  });
  const mapping = payload.mapping || {};

  let canaryLeaked = false;
  if (payload.canaryToken) {
    canaryLeaked = checkCanaryInPayload(input, payload.canaryToken);
  }

  const detectionOpts: DetectionOptions = {
    detectHighEntropySecrets: true,
    ...(options.egressDetectionOptions || {}),
  };

  let egressLeaks: DetectedEntity[] | undefined;
  let egressLeakDetected: boolean | undefined;
  let workingInput: string | Record<string, unknown> | unknown[] = input;

  if (options.scanOutputForNewPii) {
    egressLeaks = collectEgressLeaks(input, detectionOpts);
    egressLeakDetected = egressLeaks.length > 0;
    if (egressLeakDetected && options.redactEgressLeaks) {
      workingInput = redactEgressInPayload(input, detectionOpts) as
        | string
        | Record<string, unknown>
        | unknown[];
    }
  }

  let restoredText: string | undefined;
  let restoredJson: unknown | undefined;
  let restoredCount = 0;

  if (typeof workingInput === 'string') {
    const res = restoreString(workingInput, mapping);
    restoredText = res.restored;
    restoredCount = res.count;
  } else {
    const counter = { total: 0 };
    restoredJson = traverseAndRestoreJson(workingInput, mapping, counter);
    restoredCount = counter.total;
  }

  return {
    restoredText,
    restoredJson,
    restoredCount,
    canaryLeaked,
    egressLeakDetected,
    egressLeaks,
  };
}
