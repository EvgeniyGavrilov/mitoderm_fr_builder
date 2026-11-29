import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { captureElement } from './capture-element.mjs';

const chromePath = process.env.CHROME_BIN || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function browser(profile) {
  const proc = spawn(chromePath, ['--headless=new', '--disable-gpu', '--no-first-run',
    '--no-default-browser-check', '--disable-background-networking', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let ws;
  const pending = new Map();
  let next = 0;
  async function close() {
    ws?.close();
    for (const p of pending.values()) { clearTimeout(p.timer); p.reject(new Error('Browser closed')); }
    if (proc.exitCode === null && proc.signalCode === null) {
      const exited = once(proc, 'exit');
      proc.kill('SIGTERM');
      const timer = setTimeout(() => proc.kill('SIGKILL'), 3000);
      await exited;
      clearTimeout(timer);
    }
  }
  try {
    const endpoint = await new Promise((resolve, reject) => {
      let log = '';
      const timer = setTimeout(() => reject(new Error('Chrome startup timed out: ' + log.slice(-1000))), 15000);
      const finish = (error, value) => { clearTimeout(timer); error ? reject(error) : resolve(value); };
      proc.on('error', error => finish(error));
      proc.on('exit', () => finish(new Error('Chrome exited: ' + log.slice(-1000))));
      proc.stderr.on('data', chunk => { log += chunk; const found = log.match(/DevTools listening on (ws:\/\/\S+)/); if (found) finish(null, found[1]); });
    });
    const pages = await (await fetch(new URL(endpoint).origin.replace('ws:', 'http:') + '/json/list')).json();
    ws = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    const contexts = new Map();
    const requests = [];
    ws.onmessage = ({ data }) => {
      const response = JSON.parse(data);
      if (response.method === 'Runtime.executionContextCreated') {
        const context = response.params.context;
        if (context.auxData?.isDefault) contexts.set(context.auxData.frameId, context.id);
      }
      if (response.method === 'Network.requestWillBeSent') requests.push(response.params.request.url);
      const p = pending.get(response.id);
      if (!p) return;
      pending.delete(response.id); clearTimeout(p.timer);
      response.error ? p.reject(new Error(JSON.stringify(response.error))) : p.resolve(response.result);
    };
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      const id = ++next;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 35000);
      pending.set(id, { resolve, reject, timer });
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
    const evaluate = async (expression, sessionId, contextId) => {
      let result;
      try { result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, ...(contextId ? { contextId } : {}) }, sessionId); }
      catch (error) { throw new Error(`${error.message}: ${expression.slice(0, 100)} … ${expression.slice(-100)}`); }
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || JSON.stringify(result.exceptionDetails));
      return result.result.value;
    };
    const until = async (expression, sessionId, contextId) => {
      for (let i = 0; i < 100; i++) { if (await evaluate(expression, sessionId, contextId)) return; await delay(100); }
      throw new Error('Browser condition timed out: ' + expression);
    };
    await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
    return { send, evaluate, until, close, contexts, requests };
  } catch (error) { await close(); throw error; }
}

test('snapshot keeps rendered styles, resources and state in an offline script-free iframe', { timeout: 90000 }, async t => {
  const fixture = await readFile(new URL('./fixture.html', import.meta.url));
  const font = await readFile(new URL('../../../../mitoderm_fr/src/app/components/SpecialistsInvitation/v11/assets/Rubik-SemiBold.ttf', import.meta.url));
  const svg = (width, height) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#743aa0"/><circle cx="16" cy="16" r="10" fill="#e7ca7c"/></svg>`;
  const server = createServer((req, res) => {
    const assets = { '/': ['text/html', fixture], '/font.ttf': ['font/ttf', font], '/tile.svg': ['image/svg+xml', svg(30, 30)], '/photo.svg': ['image/svg+xml', svg(96, 64)] };
    const asset = assets[req.url];
    res.writeHead(asset ? 200 : 404, { 'Content-Type': asset?.[0] || 'text/plain' });
    res.end(asset?.[1] || 'missing');
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(() => { server.closeAllConnections(); server.close(); });
  const artifacts = await mkdtemp(join(tmpdir(), 'figma-capture-'));
  const profile = join(artifacts, 'chrome');
  const b = await browser(profile);
  t.after(async () => { await b.close(); await rm(profile, { recursive: true, force: true }); });
  await b.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 800, deviceScaleFactor: 1, mobile: false });
  await b.send('Page.navigate', { url: origin });
  await b.until('document.readyState === "complete" && document.fonts.status === "loaded" && document.querySelector("#card img").naturalWidth === 96');
  const capture = (selector, options = {}) => b.evaluate(`(${captureElement.toString()})(${JSON.stringify(selector)},${JSON.stringify(options)})`);
  const measure = `(() => { const card = document.querySelector('#card'); const image = card.querySelector('img'); const title = card.querySelector('h2'); return {
    width: card.getBoundingClientRect().width, height: card.getBoundingClientRect().height,
    color: getComputedStyle(card).color, radius: getComputedStyle(card).borderRadius,
    font: document.fonts.check('600 16px CaptureFixture'), fontFaces: document.fonts.size,
    before: getComputedStyle(title, '::before').content, beforeColor: getComputedStyle(title, '::before').color,
    imageWidth: image.naturalWidth, input: card.querySelector('#name').value,
    textarea: card.querySelector('#note').value, selected: card.querySelector('#choice').value
  }; })()`;
  const expected = await b.evaluate(measure);
  const beforeDOM = await b.evaluate('document.documentElement.outerHTML');
  const snapshot = await capture('#card');
  assert.equal(await b.evaluate('document.documentElement.outerHTML'), beforeDOM, 'capture must leave source DOM intact');
  assert.equal(snapshot.stats.resources, 3, 'deduplicate shared background/pseudo asset');
  assert.ok(snapshot.html.includes('data:font/ttf;base64,'));
  assert.ok(!snapshot.html.includes('secret-value'));
  assert.ok(!snapshot.html.includes('hidden-secret'));
  assert.ok(snapshot.diagnostics.some(d => d.code === 'PRIVATE_INPUT_OMITTED'));
  assert.ok(snapshot.diagnostics.some(d => d.code === 'UNSUPPORTED_ELEMENT' && d.message === 'script'));
  for (const [selector, error] of [['#missing', 'SELECTOR_MISSING'], ['img', 'SELECTOR_AMBIGUOUS'], ['[', 'SELECTOR_INVALID']]) {
    await assert.rejects(capture(selector), new RegExp(error));
  }
  await assert.rejects(capture('#card', { nodes: 2 }), /NODE_LIMIT/);
  await assert.rejects(capture('#card', { resourceBytes: 10 }), /RESOURCE_BYTES_LIMIT/);
  await assert.rejects(capture('#card', { htmlBytes: 10 }), /HTML_BYTES_LIMIT/);
  const bad = await capture('#bad');
  assert.ok(bad.diagnostics.some(d => d.code === 'RESOURCE_UNAVAILABLE'));
  assert.ok(bad.diagnostics.some(d => d.code === 'UNSUPPORTED_ELEMENT' && d.message === 'canvas'));
  const originalPNG = await b.send('Page.captureScreenshot', { format: 'png', clip: { ...snapshot.bounds, scale: 1 } });
  await writeFile(join(artifacts, 'source.png'), Buffer.from(originalPNG.data, 'base64'));
  await writeFile(join(artifacts, 'snapshot.html'), snapshot.html);
  await writeFile(join(artifacts, 'manifest.json'), JSON.stringify({ ...snapshot, html: undefined }, null, 2));
  await new Promise(resolve => { server.closeAllConnections(); server.close(resolve); });
  await assert.rejects(fetch(origin), /fetch failed/, 'source server is actually unavailable');
  const viewerPath = join(artifacts, 'viewer.html');
  await writeFile(viewerPath, `<!doctype html><body style="margin:0"><iframe sandbox="" style="width:1000px;height:800px;border:0;display:block" srcdoc="${snapshot.html.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"></iframe>`);
  const requestStart = b.requests.length;
  await b.send('Page.navigate', { url: pathToFileURL(viewerPath).href });
  await b.until('location.protocol === "file:" && document.readyState === "complete"');
  let sessionId, contextId;
  for (let i = 0; i < 100; i++) {
    const targets = await b.send('Target.getTargets');
    const target = targets.targetInfos.find(target => target.type === 'iframe' && target.url === 'about:srcdoc');
    if (target) {
      sessionId = (await b.send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).sessionId;
      await b.send('Runtime.enable', {}, sessionId); break;
    }
    const tree = await b.send('Page.getFrameTree');
    const child = tree.frameTree.childFrames?.find(child => child.frame.url === 'about:srcdoc');
    contextId = child && b.contexts.get(child.frame.id);
    if (contextId) break;
    await delay(100);
  }
  assert.ok(sessionId || contextId, 'snapshot iframe context');
  await b.send('Network.enable', {}, sessionId);
  await b.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }, sessionId);
  await b.until('document.readyState === "complete" && document.fonts.status === "loaded" && document.querySelector("img")?.naturalWidth === 96', sessionId, contextId);
  assert.deepEqual(await b.evaluate(measure, sessionId, contextId), expected);
  const inert = await b.evaluate(`({scripts:document.scripts.length, handlers:document.querySelectorAll('[onclick],[onload]').length, links:document.querySelectorAll('[href],[action]').length, executed:!!window.fixtureExecuted, image:document.querySelector('img').src.startsWith('data:'), background:getComputedStyle(document.querySelector('#card')).backgroundImage.startsWith('url("data:'), parentBlocked:(()=>{try{parent.document.body;return false}catch{return true}})(), disabled:document.querySelector('#name').disabled})`, sessionId, contextId);
  assert.deepEqual(inert, { scripts: 0, handlers: 0, links: 0, executed: false, image: true, background: true, parentBlocked: true, disabled: true });
  assert.deepEqual(b.requests.slice(requestStart).filter(url => /^https?:/.test(url)), [], 'viewer makes no external HTTP requests');
  const snapshotPNG = await b.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: snapshot.bounds.width, height: snapshot.bounds.height, scale: 1 } });
  await writeFile(join(artifacts, 'snapshot.png'), Buffer.from(snapshotPNG.data, 'base64'));
  // Pixel comparison is supplemental to structural assertions, with tolerance for native disabled controls.
  const difference = await b.evaluate(`(async()=>{const load=async src=>{const i=new Image();i.src=src;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);return x.getImageData(0,0,i.width,i.height).data;};const a=await load('data:image/png;base64,${originalPNG.data}'),b=await load('data:image/png;base64,${snapshotPNG.data}');let changed=0;for(let i=0;i<a.length;i+=4)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>20)changed++;return changed/(a.length/4)})()`);
  assert.ok(difference < 0.03, `visual difference ${(difference * 100).toFixed(2)}% exceeds fixture tolerance`);
  t.diagnostic(JSON.stringify({ artifacts, difference, stats: snapshot.stats, checks: 'offline iframe, font/image/pseudo/form state, selector and limit errors, inert HTML' }));
});
