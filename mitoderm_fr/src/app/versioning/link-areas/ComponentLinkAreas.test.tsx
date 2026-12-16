import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ComponentLinkAreas, LinkAreasPanel } from './ComponentLinkAreas';
import { LanguageProvider } from '@i18n/i18n';
import { editorFetch } from '@app/auth/api';
import { emptyLayer, type LinkAreasDocument } from './document';
import { bundledLayer } from './catalog';
import { LAYER_SAVED_EVENT } from './useLayerState';
vi.mock('@app/auth/api', () => ({ editorFetch: vi.fn(), AUTH_LOST_EVENT: 'auth-lost' }));
vi.mock('./catalog', () => ({ bundledLayer: vi.fn() }));
let sources: Map<string, LinkAreasDocument>;
beforeEach(() => {
  localStorage.setItem('mitoderm-lang', 'ru'); sources = new Map();
  vi.mocked(bundledLayer).mockImplementation((id, version) => sources.get(`${id}/${version}`) ?? emptyLayer());
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 800, 400));
  vi.mocked(editorFetch).mockImplementation(async (_path, options) => {
    expect(options?.method).toBe('PATCH');
    const payload = JSON.parse(String(options?.body));
    return Response.json({ ...payload, revision: 'a'.repeat(64), exists: true });
  });
});
function Example({ version = 'v1', panel = true }: { version?: string; panel?: boolean }) {
  return <LanguageProvider><ComponentLinkAreas componentId="Example" version={version}>
    <section data-testid="content">Содержимое</section>{panel && <LinkAreasPanel />}
  </ComponentLinkAreas></LanguageProvider>;
}
const open = () => fireEvent.click(screen.getByRole('button', { name: 'Настроить области' }));
const toggle = () => fireEvent.click(screen.getByRole('checkbox', { name: 'Использовать области ссылок' }));
function add(name = 'Товар') {
  fireEvent.click(screen.getByRole('button', { name: 'Добавить область' }));
  fireEvent.change(screen.getAllByLabelText('Название области').at(-1)!, { target: { value: name } });
  fireEvent.change(screen.getAllByLabelText('Ссылка области').at(-1)!, { target: { value: '/catalog' } });
}
async function save() { fireEvent.click(screen.getByRole('button', { name: 'Сохранить области' })); await screen.findByText('Области сохранены'); }
const layer = (): LinkAreasDocument => ({ schemaVersion: 1, enabled: true, areas: [{ id: 'one', name: 'Товар', href: '/catalog', label: { en: '', ru: '', he: '' }, desktop: [50, 50, 20, 20], mobile: [50, 50, 40, 20] }] });

it('opens immediately from JSON, exposes only the settings button in the toolbar and saves without GET', async () => {
  render(<Example />);
  expect(screen.queryByRole('checkbox')).toBeNull(); expect(editorFetch).not.toHaveBeenCalled();
  open(); expect(screen.getByRole('checkbox')).toBeEnabled(); toggle(); add();
  expect(screen.queryByText('Загрузить сохранённое и отменить правки')).toBeNull();
  expect(editorFetch).not.toHaveBeenCalled();
  await save();
  expect(editorFetch).toHaveBeenCalledTimes(1);
  const payload = JSON.parse(String(vi.mocked(editorFetch).mock.calls[0][1]?.body));
  expect(payload).toMatchObject({ componentId: 'Example', version: 'v1', expected: emptyLayer(), document: { enabled: true } });
  expect(payload).not.toHaveProperty('expectedRevision');
  toggle(); await save();
  expect(JSON.parse(String(vi.mocked(editorFetch).mock.calls[1][1]?.body)).document.areas).toHaveLength(1);
});
it('shows bundled areas without APIs and resets drafts locally', () => {
  sources.set('Example/v1', layer()); render(<Example />);
  expect(screen.getByRole('link', { name: 'Товар' })).toHaveStyle({ pointerEvents: 'auto' });
  open(); fireEvent.change(screen.getByLabelText('Ссылка области'), { target: { value: '/changed' } });
  fireEvent.click(screen.getByRole('button', { name: 'Отменить изменения' }));
  expect(screen.getByLabelText('Ссылка области')).toHaveValue('/catalog');
  fireEvent.click(screen.getByRole('button', { name: 'Закрыть настройки областей' }));
  expect(screen.getByRole('link', { name: 'Товар' })).toHaveStyle({ pointerEvents: 'auto' });
  expect(editorFetch).not.toHaveBeenCalled();
});
it('updates link geometry on scroll without a permanent animation loop', () => {
  sources.set('Example/v1', layer());
  const animation = vi.spyOn(window, 'requestAnimationFrame');
  render(<Example />);
  expect(animation).not.toHaveBeenCalled();
  expect(screen.getByRole('link', { name: 'Товар' })).toBeInTheDocument();
  fireEvent.scroll(window);
  expect(screen.getByRole('link', { name: 'Товар' })).toHaveStyle({ pointerEvents: 'auto' });
});

it('keeps invalid and conflicting drafts off the server, follows JSON updates and resets to the newest snapshot', async () => {
  const view = render(<Example />); open(); toggle(); add();
  vi.mocked(editorFetch).mockResolvedValueOnce(Response.json({ error: { code: 'revision_conflict' } }, { status: 409 }));
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить области' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('JSON версии изменился');
  expect(screen.getByRole('button', { name: 'Сохранить области' })).toBeDisabled();
  sources.set('Example/v1', layer()); view.rerender(<Example />);
  expect(screen.getByLabelText('Ссылка области')).toHaveValue('/catalog');
  fireEvent.click(screen.getByRole('button', { name: 'Отменить изменения' }));
  expect(screen.getByLabelText('Название области')).toHaveValue('Товар');
  fireEvent.change(screen.getByLabelText('Ссылка области'), { target: { value: '' } });
  expect(screen.getByRole('button', { name: 'Сохранить области' })).toBeDisabled();
  expect(editorFetch).toHaveBeenCalledTimes(1);
});
it('updates clean instances on file changes while preserving dirty drafts', () => {
  sources.set('Example/v1', layer()); const view = render(<Example />); open();
  fireEvent.change(screen.getByLabelText('Название области'), { target: { value: 'Черновик' } });
  sources.set('Example/v1', { ...layer(), areas: [{ ...layer().areas[0], href: '/new' }] }); view.rerender(<Example />);
  expect(screen.getByLabelText('Название области')).toHaveValue('Черновик');
  expect(screen.getByRole('alert')).toHaveTextContent('JSON версии изменился');
  fireEvent.click(screen.getByRole('button', { name: 'Отменить изменения' }));
  expect(screen.getByLabelText('Ссылка области')).toHaveValue('/new');
  expect(editorFetch).not.toHaveBeenCalled();
});
it('isolates owners and ignores a late save response after switching versions', async () => {
  let finish!: (response: Response) => void;
  vi.mocked(editorFetch).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const view = render(<Example />); open(); toggle(); add();
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить области' }));
  view.rerender(<Example version="v2" />);
  await act(async () => finish(Response.json({ componentId: 'Example', version: 'v1', revision: 'a'.repeat(64), exists: true, document: layer() })));
  expect(screen.getByRole('checkbox')).not.toBeChecked(); expect(screen.queryByLabelText('Ссылка области')).toBeNull();
});
it('keeps dirty edits when another placement saves and allows local reset', () => {
  render(<Example />); open(); toggle(); add('Черновик');
  act(() => window.dispatchEvent(new CustomEvent(LAYER_SAVED_EVENT, { detail: { componentId: 'Example', version: 'v1', document: layer() } })));
  expect(screen.getByLabelText('Название области')).toHaveValue('Черновик');
  fireEvent.click(screen.getByRole('button', { name: 'Отменить изменения' }));
  expect(screen.getByLabelText('Название области')).toHaveValue('Товар');
});
it('locks an invalid JSON source instead of silently replacing it', () => {
  vi.mocked(bundledLayer).mockImplementation(() => { throw new Error('invalid'); });
  render(<Example />); open();
  expect(screen.getByRole('alert')).toHaveTextContent('Некорректный link-areas.json');
  expect(screen.getByRole('button', { name: 'Сохранить области' })).toBeDisabled(); expect(screen.getByRole('checkbox')).toBeDisabled();
  expect(editorFetch).not.toHaveBeenCalled();
});
it('edits mobile coordinates independently of desktop', async () => {
  sources.set('Example/v1', layer()); render(<Example />); open();
  fireEvent.click(screen.getByRole('button', { name: 'Телефон' }));
  fireEvent.change(screen.getByLabelText('X %'), { target: { value: '35' } }); await save();
  const { document } = JSON.parse(String(vi.mocked(editorFetch).mock.calls[0][1]?.body));
  expect(document.areas[0].mobile[0]).toBe(35); expect(document.areas[0].desktop[0]).toBe(50);
});

it('draws a polygon on the component, mirrors the other viewport and saves its points', async () => {
  render(<Example />); open();
  fireEvent.click(screen.getByRole('button', { name: 'Добавить многоугольник' }));
  expect(screen.getByRole('checkbox', { name: 'Использовать области ссылок' })).toBeChecked();
  expect(screen.getByRole('button', { name: 'Сохранить области' })).toBeDisabled();
  const surface = document.querySelector<HTMLElement>('[data-link-areas-layer][data-drawing="area-1"]')!;
  for (const [clientX, clientY] of [[90, 60], [410, 60], [250, 220]]) fireEvent(surface, new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX, clientY }));
  expect(screen.getAllByLabelText(/^X \d+ %/)).toHaveLength(3);
  fireEvent.change(screen.getByLabelText('Название области'), { target: { value: 'Сложная фигура' } });
  fireEvent.change(screen.getByLabelText('Ссылка области'), { target: { value: '/catalog' } });
  fireEvent.click(screen.getByRole('button', { name: 'Завершить фигуру' }));
  const link = screen.getByRole('link', { name: 'Сложная фигура' }) as HTMLAnchorElement;
  expect(link.style.clipPath).toBe('polygon(10% 10%, 50% 10%, 30% 50%)');
  await save();
  const savedDocument = JSON.parse(String(vi.mocked(editorFetch).mock.calls[0][1]?.body)).document;
  expect(savedDocument.areas[0].desktop).toEqual([[10, 10], [50, 10], [30, 50]]);
  expect(savedDocument.areas[0].mobile).toEqual(savedDocument.areas[0].desktop);
});

it('restores the original polygon when point editing is cancelled', () => {
  const polygon = layer(); polygon.areas[0].desktop = [[10, 10], [80, 10], [50, 80]]; polygon.areas[0].mobile = [[20, 20], [60, 20], [50, 60]];
  sources.set('Example/v1', polygon); render(<Example />); open();
  fireEvent.click(screen.getByRole('button', { name: 'Изменить точки на компоненте' }));
  const surface = document.querySelector<HTMLElement>('[data-link-areas-layer][data-drawing="one"]')!;
  fireEvent(surface, new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 330, clientY: 300 }));
  expect(screen.getAllByLabelText(/^X \d+ %/)).toHaveLength(4);
  fireEvent.keyDown(surface, { key: 'Escape' });
  expect(screen.getAllByLabelText(/^X \d+ %/)).toHaveLength(3);
  expect(screen.getByLabelText('X 1 %')).toHaveValue(10);
  expect(screen.getByRole('button', { name: 'Сохранить области' })).toBeDisabled();
});
