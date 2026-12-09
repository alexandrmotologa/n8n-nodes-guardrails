import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

const entry = path.join(__dirname, 'benchmark.ts');
const outDir = path.join(__dirname, '.tmp');
const outFile = path.join(outDir, 'benchmark.cjs');

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

esbuild.buildSync({
  entryPoints: [entry],
  outfile: outFile,
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
});

try {
  require(outFile);
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}
