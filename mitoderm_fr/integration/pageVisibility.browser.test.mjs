import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const chrome = process.env.CHROME_BIN || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);

test('visibility control reveals hidden page content in flow and Ctrl+E keeps its selector when previews are disabled', { timeout: 30000 }, async () => {
  assert.ok(chrome, 'Set CHROME_BIN to a Chrome/Chromium executable');
  const directory = await mkdtemp(path.join(tmpdir(), 'mito-page-visibility-'));
  try {
    const bundle = await build({ entryPoints: [path.join(root, 'integration/pageVisibility.fixture.tsx')], bundle: true, write: false, outdir: directory, format: 'iife', jsx: 'automatic', alias: { '@app': path.join(root, 'src/app') }, define: { 'process.env.NODE_ENV': '"test"', 'import.meta.env.DEV': 'true', 'import.meta.env.MODE': '"versions"' } });
    const script = bundle.outputFiles.find(file => file.path.endsWith('.js')).text;
    const css = bundle.outputFiles.find(file => file.path.endsWith('.css')).text;
    const editingCSS = await readFile(path.join(root, 'src/styles/editing.css'), 'utf8');
    const file = path.join(directory, 'test.html');
    await writeFile(file, `<html><head><style>html,body{margin:0;padding:0}section{height:180px}${css}${editingCSS}</style></head><body><script>${script}</script></body></html>`);
    const { stdout } = await promisify(execFile)(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', `--user-data-dir=${directory}/profile`, '--window-size=1000,1000', '--virtual-time-budget=3000', '--dump-dom', pathToFileURL(file).href], { timeout: 20000, maxBuffer: 4 * 1024 * 1024 });
    const match = stdout.match(/<pre id="result">([\s\S]*?)<\/pre>/);
    assert.ok(match, 'Browser did not return a result');
    assert.deepEqual(JSON.parse(match[1].replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&')), { passed: true });
  } finally { await rm(directory, { recursive: true, force: true }); }
});
