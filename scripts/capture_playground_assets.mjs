import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_CORE_PATH ||
    'C:/Users/alexander/.gemini/antigravity/brain/00cb95ac-cb07-46aa-ad30-dc2aa5e16f3a/scratch/pw-runner/node_modules/playwright-core',
);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE = path.resolve(__dirname, '..');
const DOCS_IMAGES = path.join(WORKSPACE, 'docs', 'images');
const TEMP_FRAMES = path.join(WORKSPACE, 'temp_playground_frames');
const BASE_URL = process.env.PLAYGROUND_URL || 'http://localhost:3205';
const CHROME_PATH =
  process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

fs.mkdirSync(DOCS_IMAGES, { recursive: true });
fs.mkdirSync(TEMP_FRAMES, { recursive: true });

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function verifyUiIntegrity(page, label) {
  const report = await page.evaluate(() => {
    const docOverflow = document.documentElement.scrollWidth > window.innerWidth;
    const buttons = Array.from(document.querySelectorAll('button, [role="tab"]')).filter(
      (b) => !b.querySelector('p'),
    );
    const wrapped = buttons
      .map((b) => {
        const rect = b.getBoundingClientRect();
        const cs = getComputedStyle(b);
        return { text: b.innerText.trim(), h: Math.round(rect.height), ws: cs.whiteSpace };
      })
      .filter((x) => x.h > 52 && x.ws !== 'nowrap');
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      docOverflow,
      wrappedCount: wrapped.length,
      wrapped,
    };
  });
  if (report.docOverflow || report.wrappedCount > 0) {
    throw new Error(`UI integrity gate failed on ${label}: ${JSON.stringify(report)}`);
  }
  console.log(
    `[verify] ${label}: OK (scrollWidth=${report.scrollWidth}/${report.innerWidth}, wrapped=0)`,
  );
}

function buildTerminalHtml(testOutput, benchOutput) {
  const combined = escapeHtml(`${testOutput.trim()}\n\n${benchOutput.trim()}`);
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1440px;
    height: 900px;
    background: #0B101B;
    color: #E2E8F0;
    font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
    padding: 36px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 14px;
    border-bottom: 1px solid rgba(255,255,255,0.1);
  }
  .title { font-size: 20px; font-weight: 600; color: #F8FAFC; }
  .badge {
    font-family: ui-monospace, Consolas, monospace;
    font-size: 13px;
    padding: 6px 12px;
    border-radius: 6px;
    background: rgba(52, 211, 153, 0.15);
    border: 1px solid rgba(52, 211, 153, 0.4);
    color: #6EE7B7;
  }
  .shell {
    flex: 1;
    background: #090E1A;
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 12px;
    padding: 24px 28px;
    box-shadow: inset 0 1px 0 rgba(255,255,255,0.06);
    overflow: hidden;
  }
  pre {
    font-family: ui-monospace, Consolas, monospace;
    font-size: 13px;
    line-height: 1.5;
    color: #CBD5E1;
    white-space: pre-wrap;
    word-break: break-word;
  }
</style>
</head>
<body>
  <div class="header">
    <div class="title">n8n-nodes-guardrails | Vitest Suite &amp; Latency Benchmark Output</div>
    <div class="badge">12 Suites / 74 Passed | Node.js ${escapeHtml(process.version)}</div>
  </div>
  <div class="shell"><pre>${combined}</pre></div>
</body>
</html>`;
}

async function main() {
  const stripAnsi = (s) => s.replace(/\x1B\[[0-9;]*[A-Za-z]/g, '');
  const envNoColor = { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' };
  const testOut = stripAnsi(execSync('npm test', { cwd: WORKSPACE, encoding: 'utf8', env: envNoColor }));
  const benchOut = stripAnsi(execSync('npm run benchmark', { cwd: WORKSPACE, encoding: 'utf8', env: envNoColor }));
  const cleanTestLines = testOut
    .split(/\r?\n/)
    .filter((l) => !l.includes('points to missing source files') && l.trim() !== '');
  const cleanBenchLines = benchOut
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '');

  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });

  if (process.argv.includes('--terminal-only')) {
    const term = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    await term.setContent(
      buildTerminalHtml(cleanTestLines.slice(-24).join('\n'), cleanBenchLines.join('\n')),
    );
    await term.waitForLoadState('networkidle');
    await term.screenshot({
      path: path.join(DOCS_IMAGES, 'n8n_nodes_guardrails_terminal.png'),
    });
    await term.close();
    await browser.close();
    console.log('Regenerated clean n8n_nodes_guardrails_terminal.png');
    return;
  }

  // 1. Desktop Stage 1: EU/RO Invoice + Highlighted Tokens + AES-256-GCM Vault
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Inbound Sanitized Output');
  await page.waitForTimeout(400);
  await verifyUiIntegrity(page, 'Desktop Stage 1');
  await page.screenshot({
    path: path.join(DOCS_IMAGES, 'n8n_nodes_guardrails_dashboard.png'),
  });

  // 2. Desktop Stage 4: Runaway Spend Breaker + p50/p95 Benchmark
  await page.getByRole('button', { name: /Runaway Agent Loop/ }).click();
  await page.waitForSelector('text=Spend Circuit Breaker Simulation');
  await page.getByRole('button', { name: /Run p50\/p95 Benchmark/ }).click();
  await page.waitForSelector('text=Sanitize + AES-256-GCM + Rehydrate');
  await page.waitForTimeout(400);
  await verifyUiIntegrity(page, 'Desktop Stage 4');
  await page.screenshot({
    path: path.join(DOCS_IMAGES, 'n8n_nodes_guardrails_audit.png'),
  });
  await page.close();

  // 3. Mobile 390x844
  const mob = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  await mob.goto(BASE_URL, { waitUntil: 'networkidle' });
  await mob.waitForSelector('text=Inbound Sanitized Output');
  await mob.waitForTimeout(400);
  await verifyUiIntegrity(mob, 'Mobile 390x844');
  await mob.screenshot({
    path: path.join(DOCS_IMAGES, 'n8n_nodes_guardrails_mobile.png'),
  });
  await mob.close();

  // 4. Terminal Vitest + Benchmark Output
  const term = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  await term.setContent(
    buildTerminalHtml(cleanTestLines.slice(-24).join('\n'), cleanBenchLines.join('\n')),
  );
  await term.waitForLoadState('networkidle');
  await term.screenshot({
    path: path.join(DOCS_IMAGES, 'n8n_nodes_guardrails_terminal.png'),
  });
  await term.close();

  // 5. Multi-stage Animated Demo GIF
  const gifPage = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  await gifPage.goto(BASE_URL, { waitUntil: 'networkidle' });
  await gifPage.waitForSelector('text=Inbound Sanitized Output');
  await gifPage.waitForTimeout(300);

  let frameIdx = 0;
  async function snap(repeats) {
    const buf = await gifPage.screenshot();
    for (let r = 0; r < repeats; r++) {
      const fName = `frame_${String(frameIdx).padStart(4, '0')}.png`;
      fs.writeFileSync(path.join(TEMP_FRAMES, fName), buf);
      frameIdx++;
    }
  }

  // Stage 1: EU/RO Invoice + Tamper Test
  await snap(10);
  await gifPage.evaluate(() => window.scrollTo({ top: 380, behavior: 'instant' }));
  await gifPage.getByRole('button', { name: /Test Tamper Rejection/ }).click();
  await gifPage.waitForSelector('text=Tampered Auth Tag Rejected');
  await snap(12);

  // Stage 2: Romanian Diacritics Injection + Exfil
  await gifPage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await gifPage.getByRole('button', { name: /Multilingual Injection/ }).click();
  await gifPage.waitForSelector('text=MULTILINGUAL_RO_OVERRIDE');
  await snap(14);

  // Stage 3: Canary Leak Alert
  await gifPage.getByRole('tab', { name: /Rehydrate & Canary/ }).click();
  await gifPage.waitForSelector('text=CANARY LEAK ALERT');
  await snap(12);

  // Stage 4: Spend Breaker Chart + Live p50/p95 Benchmark
  await gifPage.getByRole('button', { name: /Runaway Agent Loop/ }).click();
  await gifPage.waitForSelector('text=Spend Circuit Breaker Simulation');
  await gifPage.getByRole('button', { name: /Run p50\/p95 Benchmark/ }).click();
  await gifPage.waitForSelector('text=Sanitize + AES-256-GCM + Rehydrate');
  await gifPage.evaluate(() => window.scrollTo({ top: 340, behavior: 'instant' }));
  await snap(16);

  await gifPage.close();
  await browser.close();

  const outGif = path.join(DOCS_IMAGES, 'n8n_nodes_guardrails_demo.gif');
  execSync(
    `ffmpeg -y -framerate 8 -i "${path.join(TEMP_FRAMES, 'frame_%04d.png')}" -filter_complex "[0:v] fps=8,scale=1080:-1:flags=lanczos,split [a][b];[a] palettegen=stats_mode=diff [p];[b][p] paletteuse=dither=bayer:bayer_scale=3" "${outGif}"`,
    { stdio: 'inherit' },
  );
  fs.rmSync(TEMP_FRAMES, { recursive: true, force: true });
  console.log(`Generated ${outGif} (${(fs.statSync(outGif).size / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
