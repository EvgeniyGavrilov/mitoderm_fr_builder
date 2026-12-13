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
const chrome = process.env.CHROME_BIN || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);

test('toolbar stays stable when its width changes and action popovers open at viewport edges', { timeout: 30000 }, async () => {
  assert.ok(chrome, 'Set CHROME_BIN to a Chrome/Chromium executable');
  const directory = await mkdtemp(path.join(tmpdir(), 'mito-version-toolbar-'));
  try {
    const bundle = await build({ entryPoints: [path.join(root, 'integration/versionToolbar.fixture.tsx')], bundle: true, write: false, outdir: directory, format: 'iife', jsx: 'automatic', alias: { '@app': path.join(root, 'src/app') },
      // Geometry fixture: avoid loading the site's Vite dictionary/component registry.
      plugins: [{ name: 'fixture-language', setup(build) {
        build.onResolve({ filter: /^@i18n\/i18n$/ }, () => ({ path: 'language', namespace: 'fixture' }));
        build.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: 'export const L = (en, ru, he) => ({en, ru, he}); export const useLang = () => ({tr: value => value.en});', loader: 'js' }));
      } }],
      define: { 'process.env.NODE_ENV': '"test"', 'import.meta.env.DEV': 'true', 'import.meta.env.MODE': '"versions"' } });
    const script = bundle.outputFiles.find(file => file.path.endsWith('.js')).text;
    const editing = await readFile(path.join(root, 'src/styles/editing.css'), 'utf8');
    const file = path.join(directory, 'test.html');
    await writeFile(file, `<html><head><style>html,body{margin:0}#target{width:800px;height:600px}.editor-drag-handle{width:32px;height:32px}${editing}</style></head><body><script>${script}</script></body></html>`);
    const { stdout } = await promisify(execFile)(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', `--user-data-dir=${directory}/profile`, '--window-size=1000,900', '--virtual-time-budget=10000', '--dump-dom', pathToFileURL(file).href], { timeout: 20000, maxBuffer: 4 * 1024 * 1024 });
    const match = stdout.match(/<pre id="result">([\s\S]*?)<\/pre>/);
    assert.ok(match, `Browser did not return a result: ${stdout.slice(-1500)}`);
    assert.deepEqual(JSON.parse(match[1].replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&')), { passed: true });
  } finally { await rm(directory, { recursive: true, force: true }); }
});
