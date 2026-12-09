import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Component as SceneNavMenu } from '@components/SceneNavMenu';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { editorFetch, isEditorAuthenticated } from '@app/auth/api';
import { useState } from 'react';
import videoSceneBlocks from '@app/pages/video-scene-test/v1/components-list.json';
import { setComponentVersion } from '../versions';

vi.mock('@app/auth/access', () => ({ requestEditAccess: (allow: () => void) => allow() }));
vi.mock('@app/auth/api', async original => ({ ...await original<typeof import('@app/auth/api')>(), editorFetch: vi.fn(), isEditorAuthenticated: vi.fn(() => true) }));
beforeEach(() => { vi.stubEnv('MODE', 'versions'); vi.stubEnv('DEV', true); vi.mocked(isEditorAuthenticated).mockReturnValue(true); });
afterEach(() => { vi.unstubAllEnvs(); Reflect.deleteProperty(document, 'elementsFromPoint'); });

it('edits inline without VersionControl, isolates instances and drops stale overrides on fresh page props', async () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 100, left: 0, top: 100, right: 800, bottom: 400, width: 800, height: 300, toJSON() {} });
  const sourceFile = 'src/app/pages/Test/v1/components-list.json';
  const placement = { sourceFile, blockKey: 'first', componentId: 'SceneNavMenu', version: 'v2' };
  const original = [{ id: 'one', name: 'One', selector: '#old' }];
  let items = original;
  vi.mocked(editorFetch).mockImplementation(async (url, options) => {
    if (!url.includes('scene-nav-target')) return new Response(null, { status: 404 });
    expect(options?.method).toBe('PATCH');
    const body = JSON.parse(String(options?.body));
    items = [{ ...original[0], selector: body.selector }];
    return Response.json({ ...placement, operation: 'assign', itemId: body.itemId, selector: body.selector });
  });
  const page = (sourceItems = original) => <>
    <SceneNavMenu items={sourceItems} __placement={placement} />
    <SceneNavMenu items={original} __placement={{ ...placement, blockKey: 'second' }} />
    <section id="old">Old</section><section id="new">New</section>
  </>;
  let update!: (items: typeof original) => void;
  function Page() { const [source, setSource] = useState(original); update = setSource; return page(source); }
  const view = renderWithLanguage(<Page />);
  const menus = view.target.querySelectorAll('nav');
  expect(document.querySelector('.version-tools-row')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Menu settings' })).toBeNull();
  expect(editorFetch).not.toHaveBeenCalled();
  fireEvent.click(within(menus[0]).getByRole('button', { name: 'Menu item settings: One' }));
  fireEvent.click(screen.getByRole('button', { name: 'Choose block: One' }));
  fireEvent.pointerMove(document.getElementById('new')!); fireEvent.click(document.getElementById('new')!);
  await waitFor(() => expect(items[0].selector).toBe('[id="new"]'));
  // A configured section activates only after reaching the viewport top.
  vi.spyOn(document.getElementById('new')!, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 300));
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [document.getElementById('new')] });
  fireEvent.scroll(window);
  await waitFor(() => expect(menus[0].querySelector('[aria-current]')).not.toBeNull());
  expect(menus[1].querySelector('[aria-current]')).toBeNull(); expect(original[0].selector).toBe('#old');
  await view.switchLanguage('ru'); expect(within(menus[0]).getByRole('button', { name: 'Настройки пункта меню: One' })).toBeVisible();
  await view.switchLanguage('he'); expect(within(menus[0]).getByRole('button', { name: 'הגדרות פריט התפריט: One' })).toBeVisible();
  act(() => update(structuredClone(original))); fireEvent.scroll(window);
  await waitFor(() => expect(menus[0].querySelector('[aria-current]')).toBeNull());
  act(() => setComponentVersion(`${sourceFile}#first`, 'v1'));
  expect(within(view.target.querySelectorAll('nav')[0]).queryByRole('button', { name: 'הגדרות פריט התפריט: One' })).toBeNull();
  expect(document.querySelector('.version-tools-row')).toBeNull();
});

it('adds the first item to an empty v1 placement', async () => {
  const placement = { sourceFile: 'src/app/pages/Test/v1/components-list.json', blockKey: 'menu', componentId: 'SceneNavMenu', version: 'v1' };
  vi.mocked(editorFetch).mockImplementation(async (_url, options) => {
    const body = JSON.parse(String(options?.body));
    expect(body).toMatchObject({ operation: 'add', placement: { expectedVersion: 'v1' }, name: 'First' });
    return Response.json({ ...placement, operation: 'add', itemId: body.itemId, name: body.name, selector: '' });
  });
  renderWithLanguage(<SceneNavMenu __placement={placement} />);
  fireEvent.click(screen.getByRole('button', { name: 'Add menu item' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'New item name' }), { target: { value: 'First' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create item' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'First' })).toBeInTheDocument());
  expect(screen.getByRole('button', { name: 'Menu item settings: First' })).toBeVisible();
});

it.each(['public', 'signed-out'])('hides all inline menu editing in %s mode', mode => {
  vi.stubEnv('MODE', mode === 'public' ? 'production' : 'versions');
  vi.mocked(isEditorAuthenticated).mockReturnValue(mode !== 'signed-out');
  renderWithLanguage(<SceneNavMenu items={[{ id: 'one', name: 'One', selector: '#old' }]} __placement={{ sourceFile: 'src/app/pages/Test/v1/components-list.json', blockKey: 'menu', componentId: 'SceneNavMenu', version: 'v2' }} />);
  expect(screen.queryByRole('button', { name: 'Menu item settings: One' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add menu item' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Menu settings' })).toBeNull(); expect(editorFetch).not.toHaveBeenCalled();
});

it('removes controls when their page placement unmounts and on logout', async () => {
  vi.mocked(editorFetch).mockResolvedValue(new Response(null, { status: 500 }));
  let remove!: () => void;
  function Page() {
    const [visible, setVisible] = useState(true); remove = () => setVisible(false);
    return visible ? <SceneNavMenu items={[{ id: 'one', name: 'One', selector: '#old' }]} __placement={{ sourceFile: 'src/app/pages/Test/v1/components-list.json', blockKey: 'menu', componentId: 'SceneNavMenu', version: 'v2' }} /> : null;
  }
  const view = renderWithLanguage(<Page />);
  expect(screen.getByRole('button', { name: 'Menu item settings: One' })).toBeVisible(); expect(editorFetch).not.toHaveBeenCalled();
  act(() => { vi.mocked(isEditorAuthenticated).mockReturnValue(false); window.dispatchEvent(new Event('storage')); });
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Menu item settings: One' })).toBeNull());
  act(remove); vi.mocked(isEditorAuthenticated).mockReturnValue(true);
  await view.switchLanguage('ru'); expect(screen.queryByRole('button', { name: 'Добавить пункт меню' })).toBeNull();
});

it('saves only the menu whose badge started picking', async () => {
  const sourceFile = 'src/app/pages/Test/v1/components-list.json';
  const original = [{ id: 'one', name: 'One', selector: '#old' }];
  const entries: Record<string, typeof original> = { first: structuredClone(original), second: structuredClone(original) };
  vi.mocked(editorFetch).mockImplementation(async (url, options) => {
    const body = JSON.parse(String(options?.body)); const key = body.placement.blockKey;
    entries[key] = [{ ...entries[key][0], selector: body.selector }];
    return Response.json({ sourceFile, componentId: 'SceneNavMenu', blockKey: key, version: 'v2', operation: 'assign', itemId: body.itemId, selector: body.selector });
  });
  const view = renderWithLanguage(<>{['first', 'second'].map(blockKey => <SceneNavMenu key={blockKey} items={original} __placement={{ sourceFile, componentId: 'SceneNavMenu', blockKey, version: 'v2' }} />)}<section id="old">Old</section><section id="new">New</section></>);
  const menus = view.target.querySelectorAll('nav');
  fireEvent.click(within(menus[1]).getByRole('button', { name: 'Menu item settings: One' }));
  fireEvent.click(screen.getByRole('button', { name: 'Choose block: One' }));
  fireEvent.pointerMove(document.getElementById('new')!); fireEvent.click(document.getElementById('new')!);
  await waitFor(() => expect(entries.second[0].selector).toBe('[id="new"]'));
  expect(entries.first).toEqual(original); expect(document.querySelector('.version-tools-row')).toBeNull();
});

it('shows video-scene-test items imported from page JSON without fetching settings', () => {
  const block = videoSceneBlocks.find(block => block.componentId === 'SceneNavMenu')!;
  const items = block.props.items!;
  renderWithLanguage(<SceneNavMenu items={items} __placement={{ sourceFile: 'src/app/pages/video-scene-test/v1/components-list.json', componentId: 'SceneNavMenu', blockKey: block.key, version: block.version }} />);
  for (const name of new Set(items.map(item => item.name))) {
    expect(screen.getAllByRole('button', { name: `Menu item settings: ${name}` })).toHaveLength(items.filter(item => item.name === name).length);
  }
  expect(screen.getByRole('button', { name: 'Add menu item' })).toBeInTheDocument(); expect(editorFetch).not.toHaveBeenCalled();
});
