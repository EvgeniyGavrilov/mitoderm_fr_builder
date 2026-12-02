import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ComponentLinkAreas, LinkAreasPanel } from '../src/app/versioning/link-areas/ComponentLinkAreas';
import { TOKEN_KEY } from '../src/app/auth/api';
const nativeFetch = globalThis.fetch;
let temporary: string, workspace: string, baseURL: string, token: string;
let server: ChildProcess;
const relative = 'src/app/components/Example/v1/link-areas.json';
const read = () => JSON.parse(readFileSync(join(workspace, relative), 'utf8'));
const legacy = '{"schemaVersion":1,"images":{"desktop":"a.webp","mobile":"b.webp"},"areas":[]}';
function write(name: string, data: string) {
  const target = join(workspace, name); mkdirSync(resolve(target, '..'), { recursive: true }); writeFileSync(target, data);
}
beforeAll(async () => {
  temporary = mkdtempSync(join(tmpdir(), 'mitoderm-link-areas-')); workspace = join(temporary, 'frontend');
  const binary = join(temporary, 'test-server');
  execFileSync('go', ['test', '-c', '-o', binary, './manager'], { cwd: resolve(process.cwd(), '../mitoderm_fr_sr'), timeout: 120000 });
  write('src/app/config/project.json', readFileSync('src/app/config/project.json', 'utf8'));
  write('src/app/components/Example/identity.json', '{"id":"Example","kind":"component"}');
  for (const version of ['v1', 'v2']) write(`src/app/components/Example/${version}/version.json`, JSON.stringify({ schemaVersion: 1, version, entry: 'Component.tsx' }));
  write('src/app/components/Example/v1/areas.json', legacy);
  server = spawn(binary, ['-test.run=^TestLinkAreasBrowserBridge$'], { env: { ...process.env, MITODERM_LINK_AREAS_TEST_ROOT: workspace }, stdio: ['pipe', 'pipe', 'pipe'] });
  baseURL = await new Promise<string>((accept, reject) => {
    let output = '';
    const timer = setTimeout(() => reject(new Error('Go test server startup timed out')), 15000);
    server.stdout!.on('data', chunk => { output += chunk; const match = output.match(/LINK_AREAS_TEST_URL=(http:\/\/[^\s]+)/); if (match) { clearTimeout(timer); accept(match[1]); } });
    server.once('error', error => { clearTimeout(timer); reject(error); });
    server.once('exit', code => { clearTimeout(timer); reject(new Error(`Go server exited: ${code}`)); });
  });
  const login = await nativeFetch(`${baseURL}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'test-editor', password: 'test-password-123' }) });
  expect(login.status).toBe(200); token = (await login.json()).token;
}, 150000);
afterAll(async () => {
  cleanup(); localStorage.clear(); vi.unstubAllGlobals();
  if (server && server.exitCode === null) await new Promise<void>(done => {
    const timer = setTimeout(() => server.kill(), 2000);
    server.once('exit', () => { clearTimeout(timer); done(); }); server.stdin?.end();
  });
  if (temporary) rmSync(temporary, { recursive: true, force: true });
});
function Editor({ version = 'v1' }: { version?: string }) {
  return <ComponentLinkAreas componentId="Example" version={version}><section>Без изображения</section><LinkAreasPanel /></ComponentLinkAreas>;
}
async function ready() { await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Области ссылок' })).toBeEnabled()); }
async function save() { fireEvent.click(screen.getByRole('button', { name: 'Сохранить области' })); await screen.findByText('Области сохранены'); }
it('persists create/delete/disable/re-enable through authenticated Go and leaves legacy settings untouched', async () => {
  expect((await nativeFetch(`${baseURL}/api/components/link-areas?componentId=Example&version=v1`)).status).toBe(401);
  localStorage.setItem(TOKEN_KEY, token);
  // Node fetch cannot consume jsdom's AbortSignal. Cancellation/late responses are
  // checked separately in the controller tests; HTTP and file writes here are real.
  vi.stubGlobal('fetch', (path: string, options?: RequestInit) => nativeFetch(baseURL + path.replace(/^\/ui-builder/, '/api'), { ...options, signal: undefined }));
  let view = render(<Editor />); await ready();
  expect(existsSync(join(workspace, relative))).toBe(false);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Области ссылок' }));
  for (const name of ['Первый', 'Второй']) {
    fireEvent.click(screen.getByRole('button', { name: 'Добавить область' }));
    fireEvent.change(screen.getAllByLabelText('Название области').at(-1)!, { target: { value: name } });
    fireEvent.change(screen.getAllByLabelText('Ссылка области').at(-1)!, { target: { value: '/catalog' } });
  }
  await save(); expect(read().areas).toHaveLength(2); expect(read()).not.toHaveProperty('images');
  view.unmount(); view = render(<Editor />); await ready();
  expect(screen.getByDisplayValue('Первый')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Удалить область: Первый' })); await save(); expect(read().areas).toHaveLength(1);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Области ссылок' })); await save(); expect(read().enabled).toBe(false); expect(read().areas).toHaveLength(1);
  view.unmount(); view = render(<Editor />); await ready(); expect(screen.getByRole('checkbox', { name: 'Области ссылок' })).not.toBeChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Области ссылок' })); expect(screen.getByDisplayValue('Второй')).toBeInTheDocument(); await save(); expect(read().enabled).toBe(true);
  const persisted = read();
  // A real competing writer changes the same file between GET and PATCH.
  write(relative, JSON.stringify({ ...persisted, enabled: false }));
  fireEvent.change(screen.getByLabelText('Название области'), { target: { value: 'Черновик' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить области' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('изменён другим редактором'); expect(read().areas[0].name).toBe('Второй');
  fireEvent.click(screen.getByRole('button', { name: 'Загрузить сохранённое и отменить правки' }));
  await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Области ссылок' })).not.toBeChecked());
  fireEvent.click(screen.getByRole('checkbox', { name: 'Области ссылок' }));
  fireEvent.click(screen.getByRole('button', { name: 'Удалить область: Второй' })); await save(); expect(read().areas).toEqual([]);
  expect(readFileSync(join(workspace, 'src/app/components/Example/v1/areas.json'), 'utf8')).toBe(legacy);
  view.rerender(<Editor version="v2" />); await ready(); expect(screen.getByRole('checkbox', { name: 'Области ссылок' })).not.toBeChecked();
  expect(existsSync(join(workspace, 'src/app/components/Example/v2/link-areas.json'))).toBe(false);
});
