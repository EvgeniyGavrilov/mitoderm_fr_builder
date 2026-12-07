import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const root = fileURLToPath(new URL('../', import.meta.url));
const chrome = process.env.CHROME_BIN || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
test('separate scene launchers stay inside their own scroll ranges', { timeout: 30000 }, async () => {
  assert.ok(chrome, 'Set CHROME_BIN');
  const directory = await mkdtemp(path.join(tmpdir(), 'mito-scene-launchers-browser-'));
  let process;
  try {
    const bundle = await build({ entryPoints: [path.join(root, 'integration/sceneLaunchers.fixture.tsx')], bundle: true, write: false, outdir: directory, format: 'iife', jsx: 'automatic', alias: { '@app': path.join(root, 'src/app') }, define: { 'process.env.NODE_ENV': '"test"' } });
    const js = bundle.outputFiles.find(file => file.path.endsWith('.js')).text;
    const css = bundle.outputFiles.find(file => file.path.endsWith('.css'))?.text ?? '';
    const file = path.join(directory, 'test.html');
    await writeFile(file, `<html><head><style>body{margin:0}main{width:100%}${css}</style></head><body><script>${js}</script></body></html>`);
    // Real frame scheduling is needed for scrollspy. Virtual time can advance
    // timers without delivering compositor scroll/rAF work in headless Chrome.
    process = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-renderer-backgrounding', '--remote-debugging-pipe', `--user-data-dir=${directory}/profile`, '--window-size=1100,1000'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
    let sequence = 0, buffer = '', onLoad;
    const pending = new Map();
    process.stdio[4].on('data', chunk => {
      buffer += chunk;
      let end;
      while ((end = buffer.indexOf('\0')) >= 0) {
        const message = JSON.parse(buffer.slice(0, end)); buffer = buffer.slice(end + 1);
        if (message.method === 'Page.loadEventFired') { onLoad?.(); onLoad = undefined; }
        const callbacks = pending.get(message.id);
        if (callbacks) { pending.delete(message.id); message.error ? callbacks.reject(message.error) : callbacks.resolve(message.result); }
      }
    });
    process.on('exit', code => { for (const task of pending.values()) task.reject(new Error(`Chrome exited: ${code}`)); pending.clear(); });
    const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      const id = ++sequence; pending.set(id, { resolve, reject });
      process.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
    const { targetId } = await call('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
    await call('Page.enable', {}, sessionId);
    const navigate = async url => {
      const loaded = new Promise(resolve => { onLoad = resolve; });
      await call('Page.navigate', { url }, sessionId);
      await loaded;
    };
    for (const [width, height] of [[1100, 1000], [500, 600]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
      await navigate(pathToFileURL(file).href);
      const result = await call('Runtime.evaluate', {
        expression: `new Promise((resolve, reject) => { const timeout = setTimeout(() => reject(new Error('Browser test timed out')), 12000); const timer = setInterval(() => { const result = document.getElementById('result'); if (result) { clearTimeout(timeout); clearInterval(timer); resolve(JSON.parse(result.textContent)); } }, 20); })`,
        awaitPromise: true, returnByValue: true,
      }, sessionId);
      assert.deepEqual(result.result?.value, { ok: true, checks: 11 }, JSON.stringify(result));
      await navigate('about:blank');
    }
  } finally {
    if (process && process.exitCode === null) await new Promise(resolve => { process.once('exit', resolve); process.kill(); });
    await rm(directory, { recursive: true, force: true });
  }
});
