import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ComponentLinkAreas, LinkAreasPanel } from './ComponentLinkAreas';
import { LanguageProvider } from '@i18n/i18n';
import { editorFetch } from '@app/auth/api';
import type { LayerResponse } from './document';
import { emptyLayer } from './document';
import { bundledLayer } from './catalog';
vi.mock('@app/auth/api', () => ({ editorFetch: vi.fn(), AUTH_LOST_EVENT: 'auth-lost' }));
vi.mock('./catalog', () => ({ bundledLayer: vi.fn() }));
let records: Map<string, LayerResponse>;
let writes: any[];
beforeEach(() => {
  localStorage.setItem('mitoderm-lang', 'ru');
  records = new Map(); writes = [];
  vi.mocked(bundledLayer).mockImplementation(() => emptyLayer());
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 10, top: 20, right: 810, bottom: 420, width: 800, height: 400, x: 10, y: 20, toJSON() {} });
  vi.mocked(editorFetch).mockImplementation(async (path, options) => {
    const payload = options?.body ? JSON.parse(String(options.body)) : null;
    const query = new URL(path, 'http://localhost').searchParams;
    const componentId = payload?.componentId ?? query.get('componentId');
    const version = payload?.version ?? query.get('version');
    const key = `${componentId}/${version}`;
    const old = records.get(key) ?? { componentId, version, revision: 'a'.repeat(64), exists: false, document: emptyLayer() };
    if (!payload) return Response.json(old);
    writes.push(payload);
    if (payload.expectedRevision !== old.revision) return Response.json({ error: { code: 'revision_conflict', message: 'reload' } }, { status: 409 });
    const saved = { ...old, revision: String(writes.length).padStart(64, '0'), exists: true, document: payload.document };
    records.set(key, saved);
    return Response.json(saved);
  });
});
function Example({ version = 'v1', panel = true }: { version?: string; panel?: boolean }) {
  return <LanguageProvider><ComponentLinkAreas componentId="Example" version={version}>
    <section data-testid="content">Содержимое без картинки</section>
    {panel && <LinkAreasPanel />}
  </ComponentLinkAreas></LanguageProvider>;
}
async function ready() { await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Области ссылок' })).toBeEnabled()); }
async function save() {
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить области' }));
  await screen.findByText('Области сохранены');
}
function add(name: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Добавить область' }));
  const names = screen.getAllByLabelText('Название области'), links = screen.getAllByLabelText('Ссылка области');
  fireEvent.change(names.at(-1)!, { target: { value: name } });
  fireEvent.change(links.at(-1)!, { target: { value: `/catalog/${names.length}` } });
}
it('adds two areas, saves, reloads, deletes one, disables and re-enables without losing the remaining area', async () => {
  const first = render(<Example />); await ready();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Области ссылок' }));
  add('Первый'); add('Второй'); await save();
  expect(writes[0].document.areas).toHaveLength(2);
  expect(writes[0].document).not.toHaveProperty('images');
  first.unmount(); render(<Example />); await ready();
  expect(screen.getByDisplayValue('Первый')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Удалить область: Первый' })); await save();
  expect(records.get('Example/v1')!.document.areas).toHaveLength(1);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Области ссылок' })); await save();
  expect(records.get('Example/v1')!.document.enabled).toBe(false);
  expect(records.get('Example/v1')!.document.areas).toHaveLength(1);
  expect(screen.queryByRole('link', { name: 'Второй' })).toBeNull();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Области ссылок' }));
  expect(screen.getByDisplayValue('Второй')).toBeInTheDocument(); await save();
  expect(screen.getByRole('link', { name: 'Второй' })).toHaveAttribute('href', '/catalog/2');
  fireEvent.click(screen.getByRole('button', { name: 'Удалить область: Второй' })); await save();
  expect(records.get('Example/v1')!.document.areas).toEqual([]);
});
it('keeps edits on conflict and requires explicit reload before saving again', async () => {
  render(<Example />); await ready();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Области ссылок' }));
  records.set('Example/v1', { componentId: 'Example', version: 'v1', revision: 'b'.repeat(64), exists: true, document: emptyLayer() });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить области' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('изменён другим редактором');
  expect(screen.getByRole('checkbox', { name: 'Области ссылок' })).toBeChecked();
  expect(screen.getByRole('button', { name: 'Сохранить области' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Загрузить сохранённое и отменить правки' }));
  await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Области ссылок' })).not.toBeChecked());
  expect(writes).toHaveLength(1);
});
it('isolates versions and ignores a late response for the previous owner', async () => {
  let finish!: (response: Response) => void;
  vi.mocked(editorFetch).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const view = render(<Example />); view.rerender(<Example version="v2" />); await ready();
  await act(async () => finish(Response.json({ componentId: 'Example', version: 'v1', revision: 'a'.repeat(64), exists: true, document: { ...emptyLayer(), enabled: true } })));
  expect(screen.getByRole('checkbox', { name: 'Области ссылок' })).not.toBeChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Области ссылок' })); await save();
  expect(writes[0].version).toBe('v2'); expect(records.has('Example/v1')).toBe(false);
});
it('does not call editor APIs or insert a layout wrapper for ordinary content', () => {
  const view = render(<Example panel={false} />);
  expect(editorFetch).not.toHaveBeenCalled();
  expect(screen.getByTestId('content').parentElement).toBe(view.container);
});
it('renders saved runtime links without editor APIs', () => {
  vi.mocked(bundledLayer).mockReturnValue({ schemaVersion: 1, enabled: true, areas: [{ id: 'one', name: 'Товар', href: '/catalog', label: { en: '', ru: '', he: '' }, desktop: [50, 50, 20, 20], mobile: [50, 50, 40, 20] }] });
  render(<Example panel={false} />);
  expect(screen.getByRole('link', { name: 'Товар' })).toHaveAttribute('href', '/catalog');
  expect(editorFetch).not.toHaveBeenCalled();
});
it('shows load failures without offering to overwrite them with an empty layer', async () => {
  vi.mocked(editorFetch).mockResolvedValueOnce(Response.json({ error: { code: 'invalid_stored_document', message: 'broken' } }, { status: 500 }));
  render(<Example />);
  expect(await screen.findByRole('alert')).toHaveTextContent('загрузить');
  expect(screen.getByRole('checkbox', { name: 'Области ссылок' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Сохранить области' })).toBeDisabled();
});
it('edits mobile geometry independently and keeps invalid drafts off the server', async () => {
  render(<Example />); await ready();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Области ссылок' }));
  fireEvent.click(screen.getByRole('button', { name: 'Добавить область' }));
  expect(screen.getByRole('button', { name: 'Сохранить области' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Ссылка области'), { target: { value: '/catalog' } });
  fireEvent.click(screen.getByRole('button', { name: 'Телефон' }));
  fireEvent.change(screen.getByLabelText('X %'), { target: { value: '35' } });
  await save();
  expect(writes[0].document.areas[0].mobile[0]).toBe(35);
  expect(writes[0].document.areas[0].desktop[0]).toBe(50);
});

it('explains that an old running Gateway must be restarted when the route is missing', async () => {
  vi.mocked(editorFetch).mockResolvedValueOnce(new Response('404 page not found', { status: 404 }));
  render(<Example />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Перезапустите Go-сервис');
  expect(screen.getByRole('checkbox', { name: 'Области ссылок' })).toBeDisabled();
});
