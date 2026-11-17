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
const chrome = process.env.CHROME_BIN || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(existsSync);

test('video content supports continuous flow and switching at anchors without overlaps', { timeout: 30000 }, async () => {
  assert.ok(chrome, 'Set CHROME_BIN to a Chrome/Chromium executable');
  const directory = await mkdtemp(path.join(tmpdir(), 'mito-video-layout-'));
  try {
    const bundle = await build({ entryPoints: [path.join(root, 'integration/videoSections.fixture.ts')], bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { '@app': path.join(root, 'src/app') }, define: { 'process.env.NODE_ENV': '"test"' } });
    const file = path.join(directory, 'test.html');
    const contentCSS = await readFile(path.join(root, 'src/app/components/component_cef287e1dd2a940ba093996c14893a2e/v1/Component.css'), 'utf8');
    await writeFile(file, `<html><head><style>html,body{margin:0;padding:0}*{box-sizing:border-box}${contentCSS}</style></head><body><script>${bundle.outputFiles[0].text}</script></body></html>`);
    const { stdout } = await promisify(execFile)(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', `--user-data-dir=${directory}/profile`, '--window-size=1000,1000', '--dump-dom', pathToFileURL(file).href], { timeout: 20000, maxBuffer: 4 * 1024 * 1024 });
    const match = stdout.match(/<pre id="result">([\s\S]*?)<\/pre>/);
    assert.ok(match, 'Browser did not return geometry results');
    const results = JSON.parse(match[1].replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&'));
    assert.equal(results.length, 40);
    assert.deepEqual(results.filter(result => result.error), []);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
