import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { strict as assert } from 'node:assert';
import { chromium } from '@playwright/test';

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4174', '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let browser;
let output = '';
server.stdout.on('data', chunk => { output += chunk; });
server.stderr.on('data', chunk => { output += chunk; });
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try { ready = (await fetch('http://127.0.0.1:4174')).ok; } catch {}
    if (ready) break;
    await delay(100);
  }
  assert(ready, `Preview did not start: ${output}`);
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1100, height: 850 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:4174');
  const editor = page.getByRole('textbox', { name: 'Opening Sentence' });
  await editor.waitFor();
  assert.equal(await editor.locator('[data-template-key]').innerText(), 'Agent Name');
  await page.screenshot({ path: 'preview.png', fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: 'preview-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await editor.click();
  await editor.pressSequentially('Production');
  await editor.press('Shift+Enter');
  await page.getByRole('button', { name: 'Company Name', exact: true }).click();
  await editor.pressSequentially('tail');
  for (let i = 0; i < 5; i++) await editor.press('Backspace');
  assert.equal(await page.getByTestId('result').textContent(), 'Production\n');
  assert.equal(await editor.locator('[data-template-key]').count(), 0);
  assert.deepEqual(errors, []);
  console.log(`Production smoke passed; ${await browser.version()}; no uncaught page errors.`);
} finally {
  await browser?.close();
  server.kill();
}
