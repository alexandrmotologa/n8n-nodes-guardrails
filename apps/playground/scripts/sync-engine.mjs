import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const playgroundRoot = path.resolve(__dirname, '..');
const coreGuardrailsDir = path.resolve(playgroundRoot, '..', '..', 'nodes', 'Guardrails');
const targetEngineDir = path.join(playgroundRoot, 'src', 'engine');

if (!fs.existsSync(coreGuardrailsDir)) {
  if (fs.existsSync(path.join(targetEngineDir, 'engine.ts'))) {
    console.log('[sync-engine] Core repo parent not present; using bundled src/engine.');
    process.exit(0);
  }
  console.error('[sync-engine] Missing core Guardrails source and src/engine.');
  process.exit(1);
}

const foldersToCopy = ['operations', 'utils'];
fs.mkdirSync(targetEngineDir, { recursive: true });
fs.copyFileSync(path.join(coreGuardrailsDir, 'engine.ts'), path.join(targetEngineDir, 'engine.ts'));

for (const folder of foldersToCopy) {
  const srcDir = path.join(coreGuardrailsDir, folder);
  const destDir = path.join(targetEngineDir, folder);
  fs.mkdirSync(destDir, { recursive: true });
  for (const file of fs.readdirSync(srcDir)) {
    if (file.endsWith('.ts')) {
      fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
    }
  }
}

console.log('[sync-engine] Synced core TypeScript engine into apps/playground/src/engine.');
