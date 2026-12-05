import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LanguageProvider } from '@i18n/i18n';
import { Component as SceneNavMenu } from '@components/SceneNavMenu';
import { TOKEN_KEY, checkEditPermission } from '../src/app/auth/api';
const nativeFetch = globalThis.fetch;
let temporary: string, workspace: string, baseURL: string, token: string;
let server: ChildProcess;
const relative = 'src/app/pages/Test/v1/components-list.json';
const read = () => JSON.parse(readFileSync(join(workspace, relative), 'utf8'));
const original = [
  { key: 'menu', componentId: 'SceneNavMenu', version: 'v2', props: { id: 'nav', items: [{ id: 'one', name: 'First', selector: '#old' }, { id: 'two', name: 'Second', selector: '#second' }] } },
  { key: 'other', componentId: 'SceneNavMenu', version: 'v2', props: { items: [{ id: 'one', name: 'Other', selector: '#old' }] } },
];
function write(name: string, data: string) {
  const target = join(workspace, name); mkdirSync(resolve(target, '..'), { recursive: true }); writeFileSync(target, data);
}
beforeAll(async () => {
  temporary = mkdtempSync(join(tmpdir(), 'mitoderm-scene-nav-')); workspace = join(temporary, 'frontend');
  const binary = join(temporary, 'test-server');
  execFileSync('go', ['test', '-c', '-o', binary, './manager'], { cwd: resolve(process.cwd(), '../mitoderm_fr_sr'), timeout: 120000 });
  write('src/app/config/project.json', readFileSync('src/app/config/project.json', 'utf8'));
  write(relative, JSON.stringify(original));
  server = spawn(binary, ['-test.run=^TestSceneNavBrowserBridge$'], { env: { ...process.env, MITODERM_SCENE_NAV_TEST_ROOT: workspace }, stdio: ['pipe', 'pipe', 'pipe'] });
  baseURL = await new Promise<string>((accept, reject) => {
    let output = '';
    const timer = setTimeout(() => reject(new Error('Go test server startup timed out')), 15000);
    server.stdout!.on('data', chunk => { output += chunk; const match = output.match(/SCENE_NAV_TEST_URL=(http:\/\/[^\s]+)/); if (match) { clearTimeout(timer); accept(match[1]); } });
    server.once('error', error => { clearTimeout(timer); reject(error); });
    server.once('exit', code => { clearTimeout(timer); reject(new Error(`Go server exited: ${code}`)); });
  });
  const login = await nativeFetch(`${baseURL}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'test-editor', password: 'test-password-123' }) });
  expect(login.status).toBe(200); token = (await login.json()).token;
}, 150000);
afterAll(async () => {
  cleanup(); localStorage.clear(); vi.unstubAllGlobals(); vi.unstubAllEnvs();
  if (server && server.exitCode === null) await new Promise<void>(done => {
    const timer = setTimeout(() => server.kill(), 2000);
    server.once('exit', () => { clearTimeout(timer); done(); }); server.stdin?.end();
  });
  if (temporary) rmSync(temporary, { recursive: true, force: true });
});
const placement = { sourceFile: relative, blockKey: 'menu', componentId: 'SceneNavMenu', version: 'v2' };
function Editor() {
  return <LanguageProvider><SceneNavMenu items={read()[0].props.items} sceneSelector={read()[0].props.sceneSelector} __placement={placement} />
    <section id="old">Old</section><section id="new">New</section><section id="second">Second</section>
    <section id="scene-a" data-scene-node="scene-a" data-readiness-provider="scene" data-ready="false" />
    <section id="scene-b" data-scene-node="scene-b" data-readiness-provider="scene" data-ready="true" /></LanguageProvider>;
}
function openSettings(name: string) {
  fireEvent.click(screen.getByRole('button', { name: `Menu item settings: ${name}` }));
}
function choose(name: string, id: string) {
  openSettings(name); fireEvent.click(screen.getByRole('button', { name: `Choose block: ${name}` }));
  fireEvent.pointerMove(document.getElementById(id)!); fireEvent.click(document.getElementById(id)!);
}
function chooseScene(name: string, scope: 'item' | 'menu', id: string) {
  openSettings(name); fireEvent.click(screen.getByRole('button', { name: `${scope === 'item' ? 'Choose button scene' : 'Choose menu scene'}: ${name}` }));
  fireEvent.pointerMove(document.getElementById(id)!); fireEvent.click(document.getElementById(id)!);
}
it('uses real authenticated Go to add, rename, assign, restore and handle conflicts', async () => {
  const endpoint = `${baseURL}/api/components/placements/scene-nav-target`;
  expect((await nativeFetch(endpoint, { method: 'PATCH' })).status).toBe(401);
  localStorage.setItem(TOKEN_KEY, token); localStorage.setItem('mitoderm-lang', 'en');
  vi.stubGlobal('fetch', (path: string, options?: RequestInit) => {
    if (path.includes('scene-nav-target')) expect(options?.method).toBe('PATCH');
    return nativeFetch(baseURL + path.replace(/^\/ui-builder/, '/api'), { ...options, signal: undefined });
  });
  vi.stubEnv('MODE', 'versions'); vi.stubEnv('DEV', true);
  expect(await checkEditPermission()).toBe(true);
  let view = render(<Editor />);
  choose('First', 'new'); await waitFor(() => expect(read()[0].props.items[0].selector).toBe('[id="new"]'));
  const expected = structuredClone(original); expected[0].props.items[0].selector = '[id="new"]'; expect(read()).toEqual(expected);
  view.unmount(); view = render(<Editor />); choose('First', 'second');
  await waitFor(() => expect(read()[0].props.items[0].selector).toBe('[id="second"]'));
  openSettings('First');
  fireEvent.change(screen.getByRole('textbox', { name: 'Menu item text' }), { target: { value: 'Renamed' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save text' }));
  await waitFor(() => expect(read()[0].props.items[0].name).toBe('Renamed'));
  expect(read()[0].props.items[0]).toMatchObject({ id: 'one', selector: '[id="second"]' });
  fireEvent.click(screen.getByRole('button', { name: 'Add menu item' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'New item name' }), { target: { value: 'Third' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create item' }));
  await waitFor(() => expect(read()[0].props.items).toHaveLength(3));
  expect(read()[0].props.items[2]).toMatchObject({ name: 'Third', selector: '' });
  choose('Third', 'old'); await waitFor(() => expect(read()[0].props.items[2].selector).toBe('[id="old"]'));
  chooseScene('Third', 'item', 'scene-a'); await waitFor(() => expect(read()[0].props.items[2].sceneSelector).toBe('[id="scene-a"]'));
  chooseScene('Third', 'menu', 'scene-b'); await waitFor(() => expect(read()[0].props.sceneSelector).toBe('[id="scene-b"]'));
  expect(read()[0].props.items[2]).toMatchObject({ selector: '[id="old"]', sceneSelector: '[id="scene-a"]' });
  view.unmount(); view = render(<Editor />); openSettings('Renamed');
  expect(screen.getByText('[id="second"]')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Close item settings' })); openSettings('Third');
  expect(screen.getByText('[id="old"]')).toBeInTheDocument(); expect(screen.getByText('[id="scene-a"]')).toBeInTheDocument();
  expect(screen.getByText('[id="scene-b"]')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Close item settings' }));
  const changed = read(); changed[0].props.items[0].selector = '#external'; changed[1].props.items[0].name = 'External edit'; write(relative, JSON.stringify(changed));
  choose('Renamed', 'new'); expect(await screen.findByRole('alert')).toHaveTextContent('The menu changed'); expect(read()).toEqual(changed);
  view.unmount(); view = render(<Editor />); openSettings('Renamed'); expect(screen.getByText('#external')).toBeInTheDocument();
});
