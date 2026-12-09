import { NextResponse } from 'next/server';
import { encryptVault, decryptVault } from '@/engine/engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const token = encryptVault({
    version: 1,
    createdAt: new Date().toISOString(),
    mapping: { '{{HEALTH_1}}': 'ok' },
    entities: [],
  });
  const decrypted = decryptVault(token);

  return NextResponse.json({
    status: 'ok',
    nodeVersion: process.version,
    cryptoAlgorithm: 'aes-256-gcm',
    vaultRoundTripOk: decrypted.mapping['{{HEALTH_1}}'] === 'ok',
    maxBodyBytes: 16 * 1024,
  });
}
