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
test('menu editing, scrollspy and dragging the picker to uncover navigation actions', { timeout: 30000 }, async () => {
  assert.ok(chrome, 'Set CHROME_BIN');
  const directory = await mkdtemp(path.join(tmpdir(), 'mito-scene-nav-browser-'));
  let process;
  try {
    const bundle = await build({ entryPoints: [path.join(root, 'integration/sceneNavTracking.fixture.tsx')], bundle: true, write: false, outdir: directory, format: 'iife', jsx: 'automatic', alias: { '@app': path.join(root, 'src/app'), '@i18n': path.join(root, 'src/app/i18n') }, define: { 'process.env.NODE_ENV': '"test"', 'import.meta.env.DEV': 'true', 'import.meta.env.MODE': '"versions"' }, plugins: [{ name: 'isolated-language', setup(build) {
      build.onResolve({ filter: /^(?:@i18n\/i18n|@app\/auth\/(?:api|useEditorAuthenticated)|@app\/versioning\/EditableText)$/ }, args => ({ path: args.path, namespace: 'test' }));
      build.onLoad({ filter: /.*/, namespace: 'test' }, args => ({ contents: args.path === '@i18n/i18n'
        ? 'export const useLang = () => ({tr:v=>v.en,dir:"ltr",t:k=>k});'
        : args.path === '@app/auth/useEditorAuthenticated' ? 'export const useEditorAuthenticated = () => true;'
        : args.path === '@app/auth/api' ? 'export const editorFetch = (...args) => window.testFetch(...args);'
        : 'export const EditableText = ({children}) => children;' }));
    } }] });
    const js = bundle.outputFiles.find(file => file.path.endsWith('.js')).text;
    const css = bundle.outputFiles.find(file => file.path.endsWith('.css'))?.text ?? '';
    const file = path.join(directory, 'test.html');
    await writeFile(file, `<html><head><style>body{margin:0;--mito-black:#191919;--mito-cream:#eee;--mito-gold:#cab888;--font-body:sans-serif}section{height:900px;background:#eee}#new{background:#ccc}${css}</style></head><body><script>${js}</script></body></html>`);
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
    for (const width of [1100, 390]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: false }, sessionId);
      await navigate(pathToFileURL(file).href);
      const result = await call('Runtime.evaluate', {
        expression: `new Promise((resolve, reject) => { const timeout = setTimeout(() => reject(new Error('Browser test timed out')), 12000); const timer = setInterval(() => { const result = document.getElementById('result'); if (result) { clearTimeout(timeout); clearInterval(timer); resolve(JSON.parse(result.textContent)); } }, 20); })`,
        awaitPromise: true, returnByValue: true,
      }, sessionId);
      assert.deepEqual(result.result?.value, { ok: true, checks: 24 }, JSON.stringify(result));
      const evaluate = async expression => {
        const response = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
        assert.ok(!response.exceptionDetails, JSON.stringify(response));
        return response.result?.value;
      };
      const geometry = await evaluate(`(() => {
        const handle = document.querySelector('.scene-anchor-picker .editor-drag-handle');
        const rect = handle.getBoundingClientRect();
        const button = document.getElementById('pick-navigation-action').getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
          buttonX: button.left + button.width / 2, buttonY: button.top + button.height / 2,
          cursor: getComputedStyle(handle).cursor, touch: getComputedStyle(handle).touchAction,
          covered: !!document.elementFromPoint(button.left + button.width / 2, button.top + button.height / 2).closest('.scene-anchor-picker') };
      })()`);
      assert.equal(geometry.covered, true);
      assert.equal(geometry.cursor, 'grab'); assert.equal(geometry.touch, 'none');
      const mouse = params => call('Input.dispatchMouseEvent', params, sessionId);
      await mouse({ type: 'mouseMoved', x: geometry.x, y: geometry.y });
      await mouse({ type: 'mousePressed', x: geometry.x, y: geometry.y, button: 'left', clickCount: 1 });
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('.editor-drag-handle')).cursor`), 'grabbing');
      await mouse({ type: 'mouseMoved', x: geometry.x, y: geometry.y + 320, button: 'left', buttons: 1 });
      await mouse({ type: 'mouseReleased', x: geometry.x, y: geometry.y + 320, button: 'left', clickCount: 1 });
      // Wait for React's position update and the compositor before hit testing.
      await evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
      assert.equal(await evaluate(`document.elementFromPoint(${geometry.buttonX}, ${geometry.buttonY}).id`), 'pick-navigation-action', JSON.stringify(await evaluate(`({ panel: document.querySelector('.scene-anchor-picker').getBoundingClientRect().toJSON(), transform: document.querySelector('.scene-anchor-picker').style.transform, hit: document.elementFromPoint(${geometry.buttonX}, ${geometry.buttonY}).outerHTML, button: document.getElementById('pick-navigation-action').getBoundingClientRect().toJSON() })`)));
      assert.equal(await evaluate(`document.body.dataset.picked ?? null`), null);
      await mouse({ type: 'mousePressed', x: geometry.buttonX, y: geometry.buttonY, button: 'left', clickCount: 1 });
      await mouse({ type: 'mouseReleased', x: geometry.buttonX, y: geometry.buttonY, button: 'left', clickCount: 1 });
      assert.equal(await evaluate(`document.body.dataset.picked`), '[id="pick-navigation-action"]');
      assert.equal(await evaluate(`document.body.dataset.navigated ?? null`), null);
      await navigate('about:blank');
    }
  } finally {
    if (process && process.exitCode === null) await new Promise(resolve => { process.once('exit', resolve); process.kill(); });
    await rm(directory, { recursive: true, force: true });
  }
});
