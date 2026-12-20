import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Both decoders use the same real MP4 to test timestamp handoff, not reversed visual content.
const root = fileURLToPath(new URL('../', import.meta.url));
const chrome = process.env.CHROME_BIN || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
test('reverse clip switches native decoders in both directions on desktop and mobile layouts', { timeout: 30000 }, async () => {
  assert.ok(chrome, 'Set CHROME_BIN');
  const directory = await mkdtemp(path.join(tmpdir(), 'mito-reverse-video-'));
  let browser;
  try {
    const video = pathToFileURL(path.join(root, 'src/app/components/VTechSystemScene/v3/media/fd590fb101073e4ecf27395e4cf688a7856e1912cc73b7bae5e84b899aea3981.mp4')).href;
    const bundle = await build({ entryPoints: [path.join(root, 'integration/reverseVideo.fixture.ts')], bundle: true, write: false, format: 'iife', define: { VIDEO_SOURCE: JSON.stringify(video), REVERSE_SOURCE: JSON.stringify(process.env.REVERSE_VIDEO_SOURCE ? pathToFileURL(path.resolve(root, process.env.REVERSE_VIDEO_SOURCE)).href : video), 'import.meta.env': '{"MODE":"test","DEV":true,"BASE_URL":"/"}', 'process.env.NODE_ENV': '"test"' } });
    const file = path.join(directory, 'test.html');
    await writeFile(file, `<html><body style="margin:0"><script>${bundle.outputFiles[0].text}</script></body></html>`);
    browser = spawn(chrome, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-renderer-backgrounding', '--allow-file-access-from-files', '--remote-debugging-pipe', `--user-data-dir=${directory}/profile`, '--window-size=640,480'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
    let id = 0, buffer = '', loaded, stderr = '';
    browser.stderr.on('data', chunk => { stderr += chunk; });
    const pending = new Map();
    browser.stdio[4].on('data', chunk => {
      buffer += chunk;
      let end;
      while ((end = buffer.indexOf('\0')) >= 0) {
        const message = JSON.parse(buffer.slice(0, end)); buffer = buffer.slice(end + 1);
        if (message.method === 'Page.loadEventFired') { loaded?.(); loaded = undefined; }
        const task = pending.get(message.id);
        if (task) { pending.delete(message.id); message.error ? task.reject(message.error) : task.resolve(message.result); }
      }
    });
    browser.on('exit', (code, signal) => { for (const task of pending.values()) task.reject(new Error(`Chrome exited: ${code ?? signal}\n${stderr}`)); pending.clear(); });
    const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      pending.set(++id, { resolve, reject }); browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
    const { targetId } = await call('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
    await call('Page.enable', {}, sessionId);
    for (const mobile of [false, true]) {
      await call('Emulation.setDeviceMetricsOverride', { width: mobile ? 390 : 1000, height: mobile ? 844 : 800, deviceScaleFactor: mobile ? 3 : 1, mobile }, sessionId);
      await call('Emulation.setTouchEmulationEnabled', { enabled: mobile }, sessionId);
      const load = new Promise(resolve => { loaded = resolve; });
      await call('Page.navigate', { url: pathToFileURL(file).href }, sessionId); await load;
      const result = await call('Runtime.evaluate', { expression: 'Promise.race([window.result, new Promise(resolve => setTimeout(() => resolve({error:"Timed out waiting for video frames"}), 15000))])', awaitPromise: true, returnByValue: true }, sessionId);
      assert.equal(result.result?.value?.ok, true, JSON.stringify(result));
      assert.equal(result.result.value.accepted, 2);
      assert.ok(result.result.value.runtime.frames > 5, JSON.stringify(result));
      console.log(JSON.stringify({ mobileEmulation: mobile, ...result.result.value }));
    }
  } finally {
    if (browser && browser.exitCode === null && browser.signalCode === null) await new Promise(resolve => { browser.once('exit', resolve); browser.kill(); });
    await rm(directory, { recursive: true, force: true });
  }
});
