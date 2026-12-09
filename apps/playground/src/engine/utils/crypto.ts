import * as crypto from 'node:crypto';

export interface VaultEntity {
  token: string;
  type: string;
  original: string;
  maskedAt: string;
}

export interface VaultPayload {
  version: number;
  keyId?: string;
  createdAt: string;
  expiresAt?: string;
  mapping: Record<string, string>;
  entities: VaultEntity[];
  canaryToken?: string;
}

export interface EncryptVaultOptions {
  keyId?: string;
}

export interface DecryptVaultOptions {
  enforceTtl?: boolean;
  maxAgeSeconds?: number;
  keyRing?: Record<string, string>;
}

const DEFAULT_SECRET = 'n8n-guardrails-ephemeral-key-seed-v1';

function deriveKey(secret?: string): Buffer {
  const chosenSecret = secret && secret.trim().length > 0 ? secret.trim() : DEFAULT_SECRET;
  return crypto.createHash('sha256').update(chosenSecret).digest();
}

function sanitizeKeyId(keyId?: string): string | undefined {
  if (!keyId || !keyId.trim()) return undefined;
  const cleaned = keyId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32);
  return cleaned.length > 0 ? cleaned : undefined;
}

/**
 * Encrypts a vault mapping into a compact authenticated token string.
 * Formats:
 * - v1.<iv_base64url>.<tag_base64url>.<ciphertext_base64url>
 * - v2.<keyId>.<iv_base64url>.<tag_base64url>.<ciphertext_base64url> (with keyId bound via GCM AAD)
 */
export function encryptVault(
  payload: VaultPayload,
  secret?: string,
  options: EncryptVaultOptions = {},
): string {
  const keyId = sanitizeKeyId(options.keyId ?? payload.keyId);
  const key = deriveKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  if (keyId) {
    cipher.setAAD(Buffer.from(keyId, 'utf8'));
  }

  const finalPayload: VaultPayload = keyId ? { ...payload, version: 2, keyId } : payload;
  const jsonString = JSON.stringify(finalPayload);
  const ciphertext = Buffer.concat([cipher.update(jsonString, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  if (keyId) {
    return [
      'v2',
      keyId,
      iv.toString('base64url'),
      tag.toString('base64url'),
      ciphertext.toString('base64url'),
    ].join('.');
  }

  return [
    'v1',
    iv.toString('base64url'),
    tag.toString('base64url'),
    ciphertext.toString('base64url'),
  ].join('.');
}

/**
 * Decrypts and authenticates a v1 or v2 (key-rotated) vault token string.
 * Throws an Error if tampered with, expired, or corrupted.
 */
export function decryptVault(
  token: string,
  secret?: string,
  options: DecryptVaultOptions = {},
): VaultPayload {
  if (!token || typeof token !== 'string') {
    throw new Error('Invalid vault token: empty or not a string');
  }

  const parts = token.trim().split('.');
  let keyId: string | undefined;
  let ivB64 = '';
  let tagB64 = '';
  let ciphertextB64 = '';

  if (parts.length === 4 && parts[0] === 'v1') {
    [, ivB64, tagB64, ciphertextB64] = parts;
  } else if (parts.length === 5 && parts[0] === 'v2') {
    [, keyId, ivB64, tagB64, ciphertextB64] = parts;
    if (!keyId) {
      throw new Error('Unsupported or malformed vault token format');
    }
  } else {
    throw new Error('Unsupported or malformed vault token format');
  }

  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(ciphertextB64, 'base64url');

  if (iv.length !== 12) {
    throw new Error('Invalid initialization vector length');
  }
  if (tag.length !== 16) {
    throw new Error('Invalid authentication tag length');
  }

  const resolvedSecret =
    keyId && options.keyRing && options.keyRing[keyId] !== undefined
      ? options.keyRing[keyId]
      : secret;

  const key = deriveKey(resolvedSecret);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  if (keyId) {
    decipher.setAAD(Buffer.from(keyId, 'utf8'));
  }
  decipher.setAuthTag(tag);

  try {
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString('utf8')) as VaultPayload;
    if (!parsed || typeof parsed !== 'object' || !parsed.mapping) {
      throw new Error('Decrypted vault payload is corrupted');
    }
    if (options.enforceTtl && parsed.expiresAt) {
      const expiresMs = Date.parse(parsed.expiresAt);
      if (Number.isFinite(expiresMs) && Date.now() > expiresMs) {
        throw new Error('Vault token has expired');
      }
    }
    if (options.maxAgeSeconds && options.maxAgeSeconds > 0 && parsed.createdAt) {
      const createdMs = Date.parse(parsed.createdAt);
      if (Number.isFinite(createdMs) && Date.now() - createdMs > options.maxAgeSeconds * 1000) {
        throw new Error('Vault token exceeded maximum allowed age');
      }
    }
    return parsed;
  } catch (error) {
    throw new Error(`Failed to decrypt vault token: ${(error as Error).message}`);
  }
}
