import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const root = fileURLToPath(new URL('../', import.meta.url));
const chrome = process.env.CHROME_BIN || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
test('link layer follows actual component geometry, scroll, mobile coordinates and enable state', { timeout: 30000 }, async () => {
  assert.ok(chrome, 'Set CHROME_BIN');
  const directory = await mkdtemp(path.join(tmpdir(), 'mito-link-areas-browser-'));
  try {
    const bundle = await build({ entryPoints: [path.join(root, 'integration/linkAreas.fixture.tsx')], bundle: true, write: false, outdir: directory, format: 'iife', jsx: 'automatic', alias: { '@app': path.join(root, 'src/app') }, define: { 'process.env.NODE_ENV': '"test"' }, plugins: [{ name: 'isolated-language', setup(build) {
      build.onResolve({ filter: /^@i18n\/i18n$/ }, () => ({ path: 'i18n', namespace: 'test' }));
      build.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: 'export const useOptionalLang = () => null; export const L = (en,ru,he) => ({en,ru,he});' }));
    } }] });
    const js = bundle.outputFiles.find(file => file.path.endsWith('.js')).text;
    const css = bundle.outputFiles.find(file => file.path.endsWith('.css'))?.text ?? '';
    const file = path.join(directory, 'test.html');
    await writeFile(file, `<html><head><style>body{margin:0;min-height:2000px}#grid{display:grid;grid-template-columns:400px 300px;gap:20px;margin:300px 40px}#content{height:300px;background:#ddd}#sibling{height:300px;background:#eee}${css}</style></head><body><script>${js}</script></body></html>`);
    const { stdout } = await promisify(execFile)(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-renderer-backgrounding', '--virtual-time-budget=2500', `--user-data-dir=${directory}/profile`, '--window-size=1100,1000', '--dump-dom', pathToFileURL(file).href], { timeout: 20000, maxBuffer: 3 * 1024 * 1024 });
    const match = stdout.match(/<pre id="result">([\s\S]*?)<\/pre>/);
    assert.ok(match, 'Browser returned no result');
    const result = JSON.parse(match[1].replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&'));
    assert.deepEqual(result, { ok: true, checks: 10 });
  } finally { await rm(directory, { recursive: true, force: true }); }
});
