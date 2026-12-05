import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { StrictMode, useState } from 'react';
import { LanguageProvider } from '@i18n/i18n';
import { editorFetch } from '@app/auth/api';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { Component as Menu } from '@components/SceneNavMenu';
import { SceneNavItemEditor } from './SceneNavTrackingEditor';
import type { TrackingItem } from './api';

vi.mock('@app/auth/access', () => ({ requestEditAccess: (allow: () => void) => allow() }));
vi.mock('@app/auth/api', async original => ({ ...await original<typeof import('@app/auth/api')>(), editorFetch: vi.fn(), isEditorAuthenticated: vi.fn(() => true) }));
const placement = { sourceFile: 'src/app/pages/Test/v1/components-list.json', blockKey: 'menu', componentId: 'SceneNavMenu', version: 'v2' };
const initial: TrackingItem[] = [{ id: 'one', name: 'Первый', selector: '#old' }, { id: 'two', name: 'Второй', selector: '#second' }];
let records: Record<string, typeof initial>, writes: any[], menuScenes: Record<string, string | undefined>;
const response = (key = 'menu', itemId = 'one', changes: Record<string, unknown> = {}) => ({ componentId: 'SceneNavMenu', sourceFile: placement.sourceFile, blockKey: key, version: 'v2', itemId, ...changes });

beforeEach(() => {
  vi.stubEnv('MODE', 'versions'); vi.stubEnv('DEV', true); localStorage.setItem('mitoderm-lang', 'ru');
  records = { menu: structuredClone(initial), other: structuredClone(initial) }; writes = []; menuScenes = { menu: undefined, other: undefined };
  vi.mocked(editorFetch).mockImplementation(async (path, options) => {
    expect(path).toContain('scene-nav-target'); expect(options?.method).toBe('PATCH');
    const payload = JSON.parse(String(options.body)); writes.push(payload);
    const key = payload.placement.blockKey;
    if (payload.operation === 'menu-scene') {
      if ((menuScenes[key] ?? '') !== payload.expectedSceneSelector) return Response.json({ error: { code: 'scene_selector_conflict' } }, { status: 409 });
      menuScenes[key] = payload.sceneSelector || undefined;
      return Response.json(response(key, '', { operation: 'menu-scene', sceneSelector: payload.sceneSelector }));
    }
    if (payload.operation === 'add') {
      if (records[key].some(item => item.id === payload.itemId)) return Response.json({ error: { code: 'item_conflict' } }, { status: 409 });
      records[key] = [...records[key], { id: payload.itemId, name: payload.name, selector: '' }];
      return Response.json(response(key, payload.itemId, { operation: 'add', name: payload.name, selector: '' }));
    }
    const item = records[key].find(item => item.id === payload.itemId);
    if (!item) return Response.json({ error: { code: 'item_not_found' } }, { status: 409 });
    if (payload.operation === 'rename') {
      if (item.name !== payload.expectedName) return Response.json({ error: { code: 'name_conflict' } }, { status: 409 });
      records[key] = records[key].map(current => current.id === item.id ? { ...current, name: payload.name } : current);
      return Response.json(response(key, item.id, { operation: 'rename', name: payload.name }));
    }
    if (payload.operation === 'scene') {
      if ((item.sceneSelector ?? '') !== payload.expectedSceneSelector) return Response.json({ error: { code: 'scene_selector_conflict' } }, { status: 409 });
      records[key] = records[key].map(current => {
        if (current.id !== item.id) return current;
        const next = { ...current }; if (payload.sceneSelector) next.sceneSelector = payload.sceneSelector; else delete next.sceneSelector; return next;
      });
      return Response.json(response(key, item.id, { operation: 'scene', sceneSelector: payload.sceneSelector }));
    }
    if (item.selector !== payload.expectedSelector) return Response.json({ error: { code: 'selector_conflict' } }, { status: 409 });
    records[key] = records[key].map(current => current.id === item.id ? { ...current, selector: payload.selector } : current);
    return Response.json(response(key, item.id, { operation: 'assign', selector: payload.selector }));
  });
});
afterEach(() => { vi.unstubAllEnvs(); Reflect.deleteProperty(document, 'elementsFromPoint'); });

function mount(key = 'menu') {
  function Page() {
    const [items] = useState(() => structuredClone(records[key]));
    return <><Menu items={items} sceneSelector={menuScenes[key]} __placement={{ ...placement, blockKey: key }} />
      <section id="old">Old</section><section id="new">New</section><section id="second">Second</section>
      <section id="plain" data-scene-node="plain">Plain</section>
      <section id="scene-a" data-scene-node="scene-a" data-readiness-provider="scene" data-ready="false" />
      <section id="scene-b" data-scene-node="scene-b" data-readiness-provider="scene" data-ready="true" /></>;
  }
  return renderWithLanguage(<Page />, { lang: 'ru' });
}
function openSettings(name: string) {
  fireEvent.click(screen.getByRole('button', { name: `Настройки пункта меню: ${name}` }));
}
function choose(name = 'Первый', target = 'new') {
  openSettings(name);
  fireEvent.click(screen.getByRole('button', { name: `Выбрать блок: ${name}` }));
  expect(screen.getByRole('dialog', { name: 'Выбор якоря на странице' })).toBeInTheDocument();
  fireEvent.pointerMove(document.getElementById(target)!); fireEvent.click(document.getElementById(target)!);
}

it('shows one overlapping pencil per item and a single settings panel', () => {
  const view = mount();
  const items = view.target.querySelectorAll('.scene-nav-menu-v2__item');
  expect(items[0].querySelectorAll('.scene-nav-item-controls button')).toHaveLength(1);
  expect(items[0].querySelector('.scene-nav-target-badge')).toBeNull();
  openSettings('Первый'); expect(screen.getByRole('dialog', { name: 'Настройки пункта меню: Первый' })).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Текст пункта меню' })).toHaveValue('Первый');
  openSettings('Второй'); expect(screen.queryByRole('dialog', { name: 'Настройки пункта меню: Первый' })).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Настройки пункта меню: Второй' })).toBeVisible();
});

it('assigns and reassigns a block from the item panel and updates scrollspy without navigation', async () => {
  const view = mount(); choose();
  await waitFor(() => expect(records.menu[0].selector).toBe('[id="new"]'));
  expect(writes[0]).toMatchObject({ operation: 'assign', componentId: 'SceneNavMenu', placement: { sourceFile: placement.sourceFile, blockKey: 'menu', expectedVersion: 'v2' }, itemId: 'one', expectedSelector: '#old', selector: '[id="new"]' });
  expect(records.other).toEqual(initial); expect(records.menu[1]).toEqual(initial[1]);
  const nav = view.target.querySelector('nav')!;
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [document.getElementById('new')!] }); fireEvent.scroll(window);
  await waitFor(() => expect(nav.querySelector('[aria-current]')).toHaveAttribute('data-anchor-id', 'one'));
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [document.getElementById('old')!] }); fireEvent.scroll(window);
  await waitFor(() => expect(nav.querySelector('[aria-current]')).toBeNull());
  const hash = location.hash, scroll = vi.spyOn(window, 'scrollTo'); fireEvent.click(nav.querySelector('[data-anchor-id="one"]')!);
  expect(location.hash).toBe(hash); expect(scroll).not.toHaveBeenCalled();
  choose('Первый', 'second'); await waitFor(() => expect(records.menu[0].selector).toBe('[id="second"]'));
  view.unmount(); mount(); openSettings('Первый');
  expect(screen.getByText('[id="second"]')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Настройки меню' })).toBeNull();
});

it('adds a new item, saves its text and binds its block', async () => {
  const view = mount();
  fireEvent.click(screen.getByRole('button', { name: 'Добавить пункт меню' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Название нового пункта' }), { target: { value: 'Третий' } });
  fireEvent.click(screen.getByRole('button', { name: 'Создать пункт' }));
  await waitFor(() => expect(records.menu).toHaveLength(3));
  const added = records.menu[2];
  expect(added).toMatchObject({ name: 'Третий', selector: '' }); expect(added.id).not.toBe('two');
  expect(view.target.querySelector(`[data-anchor-id="${added.id}"]`)).toHaveTextContent('Третий');
  choose('Третий', 'new'); await waitFor(() => expect(records.menu[2].selector).toBe('[id="new"]'));
  view.unmount(); mount(); openSettings('Третий'); expect(screen.getByRole('button', { name: 'Выбрать блок: Третий' })).toBeInTheDocument();
});

it('renames an item from its pencil panel without changing its selector or id', async () => {
  const view = mount(); openSettings('Первый');
  const input = screen.getByRole('textbox', { name: 'Текст пункта меню' });
  fireEvent.change(input, { target: { value: '  Обновлённый  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить текст' }));
  await waitFor(() => expect(records.menu[0].name).toBe('Обновлённый'));
  expect(writes[0]).toMatchObject({ operation: 'rename', itemId: 'one', expectedName: 'Первый', name: 'Обновлённый' });
  expect(records.menu[0].selector).toBe('#old');
  view.unmount(); mount(); expect(screen.getByRole('button', { name: 'Настройки пункта меню: Обновлённый' })).toBeInTheDocument();
});

it.each([409, 500])('keeps a failed assignment draft and shows HTTP %s without changing the runtime', async status => {
  mount(); vi.mocked(editorFetch).mockImplementationOnce(async () => Response.json({ error: { code: 'save_failed' } }, { status }));
  choose(); expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(records.menu).toEqual(initial); expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Закрыть сообщение' }));
  expect(screen.queryByRole('alert')).toBeNull();
});

it('keeps a failed rename in the input for retry', async () => {
  mount(); vi.mocked(editorFetch).mockImplementationOnce(async () => Response.json({ error: { code: 'save_failed' } }, { status: 500 }));
  openSettings('Первый');
  fireEvent.change(screen.getByRole('textbox', { name: 'Текст пункта меню' }), { target: { value: 'Черновик' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить текст' }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Текст пункта меню' })).toHaveValue('Черновик'); expect(records.menu).toEqual(initial);
});

it('cancels picking and text editing without calling PATCH', async () => {
  mount(); choose(); fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(records.menu[0].selector).toBe('[id="new"]'));
  const count = writes.length; openSettings('Первый');
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать блок: Первый' })); fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog', { name: 'Выбор якоря на странице' })).toBeNull();
  fireEvent.change(screen.getByRole('textbox', { name: 'Текст пункта меню' }), { target: { value: 'Не сохранять' } });
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Текст пункта меню' }), { key: 'Escape' });
  expect(screen.queryByRole('textbox', { name: 'Текст пункта меню' })).toBeNull(); expect(writes).toHaveLength(count);
});

it('keeps the original selector expectation when page JSON changes during picking', async () => {
  let update!: (items: typeof initial) => void;
  function Page() { const [items, setItems] = useState(initial); update = setItems; return <><Menu items={items} __placement={placement} /><section id="new">New</section></>; }
  const view = renderWithLanguage(<Page />, { lang: 'ru' }); openSettings('Первый');
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать блок: Первый' }));
  const updated = initial.map(item => item.id === 'one' ? { ...item, selector: '#external' } : item);
  records.menu = updated; act(() => update(updated));
  fireEvent.pointerMove(document.getElementById('new')!); fireEvent.click(document.getElementById('new')!);
  expect(await screen.findByRole('alert')).toBeInTheDocument(); expect(writes[0].expectedSelector).toBe('#old');
  expect(view.target.querySelector('nav')).toBeInTheDocument();
});

it('ignores a late PATCH response after switching placement', async () => {
  let finish!: (value: Response) => void;
  vi.mocked(editorFetch).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const onSaved = vi.fn();
  const page = (blockKey: string) => <LanguageProvider><SceneNavItemEditor key={blockKey} placement={{ ...placement, blockKey }} item={initial[0]} onSaved={onSaved} onMenuSceneSelectorSaved={vi.fn()} /><section id="new">New</section></LanguageProvider>;
  const view = render(page('menu')); choose();
  await waitFor(() => expect(editorFetch).toHaveBeenCalled()); view.rerender(page('other'));
  await act(async () => finish(Response.json(response('menu', 'one', { operation: 'assign', selector: '[id="new"]' }))));
  expect(onSaved).not.toHaveBeenCalled();
});

it('treats every item id as data, including JavaScript property names', async () => {
  records.menu[0].id = 'constructor'; mount(); choose();
  await waitFor(() => expect(records.menu[0].selector).toBe('[id="new"]')); expect(writes[0].itemId).toBe('constructor');
});

it('reads page props without network requests even in StrictMode', () => {
  render(<StrictMode><LanguageProvider><Menu items={initial} __placement={placement} /></LanguageProvider></StrictMode>);
  expect(screen.getByRole('button', { name: 'Настройки пункта меню: Первый' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Выбрать блок: Первый' })).toBeNull(); expect(editorFetch).not.toHaveBeenCalled();
});

it('selects only scene metadata providers and saves item and menu scenes independently', async () => {
  const view = mount(); openSettings('Первый');
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать сцену кнопки: Первый' }));
  fireEvent.pointerMove(document.getElementById('plain')!); fireEvent.click(document.getElementById('plain')!);
  expect(writes).toHaveLength(0); expect(screen.getByRole('dialog', { name: 'Выбор якоря на странице' })).toBeInTheDocument();
  fireEvent.pointerMove(document.getElementById('scene-a')!); fireEvent.click(document.getElementById('scene-a')!);
  await waitFor(() => expect(records.menu[0].sceneSelector).toBe('[id="scene-a"]'));
  expect(writes[0]).toMatchObject({ operation: 'scene', itemId: 'one', expectedSceneSelector: '', sceneSelector: '[id="scene-a"]' });
  const first = () => view.target.querySelector('[data-anchor-id="one"]')!;
  await waitFor(() => expect(first()).toHaveAttribute('data-scene-readiness', 'pending'));
  act(() => document.getElementById('scene-a')!.setAttribute('data-ready', 'true'));
  await waitFor(() => expect(first()).toBeEnabled());
  openSettings('Первый'); fireEvent.click(screen.getByRole('button', { name: 'Выбрать общую сцену: Первый' }));
  fireEvent.pointerMove(document.getElementById('scene-b')!); fireEvent.click(document.getElementById('scene-b')!);
  await waitFor(() => expect(menuScenes.menu).toBe('[id="scene-b"]'));
  expect(records.menu[0].sceneSelector).toBe('[id="scene-a"]');
  expect(writes.at(-1)).toMatchObject({ operation: 'menu-scene', itemId: '', expectedSceneSelector: '', sceneSelector: '[id="scene-b"]' });
  await waitFor(() => expect(view.target.querySelector('[data-anchor-id="two"]')).toHaveAttribute('data-scene-readiness', 'ready'));
});

it('clears item overrides and menu defaults through separate conflict-checked writes', async () => {
  records.menu[0].sceneSelector = '[id="scene-b"]'; menuScenes.menu = '[id="scene-a"]';
  const view = mount(); openSettings('Первый');
  fireEvent.click(screen.getByRole('button', { name: 'Сбросить сцену кнопки: Первый' }));
  await waitFor(() => expect(records.menu[0].sceneSelector).toBeUndefined());
  expect(writes[0]).toMatchObject({ operation: 'scene', expectedSceneSelector: '[id="scene-b"]', sceneSelector: '' });
  openSettings('Первый'); fireEvent.click(screen.getByRole('button', { name: 'Очистить общую сцену: Первый' }));
  await waitFor(() => expect(menuScenes.menu).toBeUndefined());
  expect(writes.at(-1)).toMatchObject({ operation: 'menu-scene', expectedSceneSelector: '[id="scene-a"]', sceneSelector: '' });
  await waitFor(() => expect(view.target.querySelector('[data-anchor-id="one"]')).toHaveAttribute('data-scene-readiness', 'not-required'));
  expect(records.menu[0].selector).toBe('#old');
});

it('shows a lost scene selector in the item panel and disables its button', async () => {
  records.menu[0].sceneSelector = '#removed-scene'; const view = mount(); openSettings('Первый');
  expect(await screen.findByText('Сцена не найдена')).toBeVisible();
  expect(view.target.querySelector('[data-anchor-id="one"]')).toBeDisabled();
  expect(view.target.querySelector('[data-anchor-id="two"]')).toBeEnabled();
});
