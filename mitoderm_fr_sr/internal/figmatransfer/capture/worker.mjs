import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { captureElement } from './capture-element.mjs';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let input;
let proc;
let ws;
let chromeLog = '';
const pending = new Map();
let next = 0;

async function close() {
  ws?.close();
  for (const item of pending.values()) { clearTimeout(item.timer); item.reject(new Error('BROWSER_CLOSED')); }
  pending.clear();
  if (proc && proc.exitCode === null && proc.signalCode === null) {
    const exited = once(proc, 'exit');
    proc.kill('SIGTERM');
    const timer = setTimeout(() => proc.kill('SIGKILL'), 3000);
    await exited;
    clearTimeout(timer);
  }
}

function send(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++next;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP_TIMEOUT')); }, 40000);
    pending.set(id, { resolve, reject, timer });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || 'BROWSER_EVALUATION_FAILED');
  return result.result.value;
}

async function until(expression) {
  for (let index = 0; index < 150; index++) {
    if (await evaluate(expression)) return;
    await delay(100);
  }
  throw new Error('PAGE_TIMEOUT');
}

function errorCode(error) {
  const message = String(error?.message || error);
  const known = ['SELECTOR_INVALID', 'SELECTOR_AMBIGUOUS', 'SELECTOR_MISSING', 'ELEMENT_NOT_VISIBLE',
    'DIMENSION_LIMIT', 'NODE_LIMIT', 'RESOURCE_COUNT_LIMIT', 'RESOURCE_BYTES_LIMIT', 'HTML_BYTES_LIMIT',
    'CAPTURE_TIMEOUT', 'ROOT_UNSUPPORTED', 'PAGE_TIMEOUT', 'ORIGIN_MISMATCH', 'NAVIGATION_FAILED', 'CDP_TIMEOUT'];
  return known.find(code => message.includes(code)) || 'CAPTURE_WORKER_FAILED';
}

try {
  let body = '';
  for await (const chunk of process.stdin) body += chunk;
  input = JSON.parse(body);
  const chromePath = input.chromePath || (process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
  proc = spawn(chromePath, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--remote-debugging-port=0', `--user-data-dir=${input.profileDir}`, 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'], env: { PATH: process.env.PATH || '', HOME: process.env.HOME || '', TMPDIR: process.env.TMPDIR || '' } });
  const endpoint = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('CHROME_START_TIMEOUT')), 15000);
    const finish = (error, value) => { clearTimeout(timer); error ? reject(error) : resolve(value); };
    proc.on('error', error => finish(error));
    proc.on('exit', () => finish(new Error('CHROME_EXITED: ' + chromeLog.slice(-500))));
    proc.stderr.on('data', chunk => {
      chromeLog += chunk;
      const found = chromeLog.match(/DevTools listening on (ws:\/\/\S+)/);
      if (found) finish(null, found[1]);
    });
  });
  const pages = await (await fetch(new URL(endpoint).origin.replace('ws:', 'http:') + '/json/list')).json();
  ws = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('CDP_CONNECTION_FAILED')); });
  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Fetch.requestPaused') {
      const params = message.params;
      let allowed = false;
      try { allowed = new URL(params.request.url).origin === input.origin; } catch { /* blocked below */ }
      send(allowed ? 'Fetch.continueRequest' : 'Fetch.failRequest', allowed
        ? { requestId: params.requestId } : { requestId: params.requestId, errorReason: 'BlockedByClient' }).catch(() => {});
    }
    const item = pending.get(message.id);
    if (!item) return;
    pending.delete(message.id);
    clearTimeout(item.timer);
    message.error ? item.reject(new Error(message.error.message)) : item.resolve(message.result);
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  await send('Emulation.setDeviceMetricsOverride', { width: input.width, height: input.height, deviceScaleFactor: 1, mobile: false });
  const navigation = await send('Page.navigate', { url: input.url });
  if (navigation.errorText) throw new Error('NAVIGATION_FAILED');
  await until(`location.origin === ${JSON.stringify(input.origin)} && document.readyState === "complete" && document.fonts.status === "loaded"`);
  await evaluate(`(() => { const selector = ${JSON.stringify(input.selector)}; const matches = document.querySelectorAll(selector); if (matches.length === 1) { const tall = matches[0].getBoundingClientRect().height > innerHeight * 0.8; matches[0].scrollIntoView({block:tall ? 'start' : 'center', inline:'nearest'}); } return true; })()`);
  await delay(1000);
  const snapshot = await evaluate(`(${captureElement.toString()})(${JSON.stringify(input.selector)})`);
  if (snapshot.page.url && new URL(snapshot.page.url).origin !== input.origin) throw new Error('ORIGIN_MISMATCH');
  const screenshot = await send('Page.captureScreenshot', { format: 'png', clip: { ...snapshot.bounds, scale: 1 }, captureBeyondViewport: true });
  const result = { snapshot, referencePng: screenshot.data };
  await close();
  process.stdout.write(JSON.stringify(result));
} catch (error) {
  try { await close(); } catch { /* the original capture error is more useful */ }
  process.stdout.write(JSON.stringify({ error: { code: errorCode(error), message: String(error?.message || error).slice(0, 2000) } }));
}
