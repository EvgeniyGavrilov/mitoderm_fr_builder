import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PageBlock, usePageBlock } from './PageBlock';
import { setHiddenPageBlocksVisible } from './pageVisibility';
import { VersionControlOverlay } from './VersionControlOverlay';
import { ComponentScrollZones } from '@app/component-layout/ComponentLayout';
import { createVersionedComponent } from './VersionedComponent';
import { applyVersionConfig } from './versions';
import configuredVersions from './component-versions.json';
import { renderWithLanguage } from '@test/renderWithLanguage';

const access = vi.hoisted(() => ({ allow: null as null | (() => void), trace: null as null | ((stage: string) => void) }));
vi.mock('../auth/access', () => ({ requestEditAccess: (allow: () => void, trace: (stage: string) => void) => { access.allow = allow; access.trace = trace; } }));
const placement = { sourceFile: 'src/app/pages/Test/v1/components-list.json', blockKey: 'first', componentId: 'Example' };
function Block() {
  const page = usePageBlock(placement)!;
  return <VersionControlOverlay muted={page.hidden} onSelectionChange={page.setSelected}
    control={close => <button onClick={close}>Close panel</button>}>
    <ComponentScrollZones><section>Hidden section</section></ComponentScrollZones>
  </VersionControlOverlay>;
}
beforeEach(() => {
  vi.stubEnv('MODE', 'versions');
  vi.stubGlobal('PointerEvent', MouseEvent);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 100, bottom: 400, left: 0, right: 800, width: 800, height: 300 } as DOMRect);
  vi.spyOn(console, 'info').mockImplementation(() => {});
  access.allow = null;
  access.trace = null;
});
afterEach(() => {
  act(() => setHiddenPageBlocksVisible(false));
  vi.unstubAllEnvs();
});

it('reveals hidden blocks from the routing control and keeps a requested block until its panel closes', async () => {
  render(<PageBlock {...placement} hidden><Block /></PageBlock>);
  expect(screen.queryByText('Hidden section')).toBeNull();
  act(() => setHiddenPageBlocksVisible(true));
  const section = screen.getByText('Hidden section');
  expect(section).toHaveAttribute('data-page-hidden-preview', 'true');
  fireEvent.pointerMove(section, { ctrlKey: true });
  fireEvent.keyDown(window, { key: 'e', code: 'KeyE', ctrlKey: true });
  act(() => setHiddenPageBlocksVisible(false));
  expect(section).toBeInTheDocument();
  act(() => access.allow!());
  fireEvent.click(await screen.findByRole('button', { name: 'Close panel' }));
  await waitFor(() => expect(screen.queryByText('Hidden section')).toBeNull());
});

it('does not reveal hidden blocks on Ctrl or hide routing-controlled previews on key release and blur', () => {
  const view = render(<PageBlock {...placement} hidden><Block /></PageBlock>);
  fireEvent.keyDown(window, { key: 'Control', ctrlKey: true });
  expect(screen.queryByText('Hidden section')).toBeNull();
  act(() => setHiddenPageBlocksVisible(true));
  expect(screen.getByText('Hidden section')).toBeInTheDocument();
  fireEvent.keyUp(window, { key: 'Control' });
  expect(screen.getByText('Hidden section')).toBeInTheDocument();
  fireEvent.blur(window);
  expect(screen.getByText('Hidden section')).toBeInTheDocument();
  act(() => setHiddenPageBlocksVisible(false));
  expect(screen.queryByText('Hidden section')).toBeNull();
  view.unmount();
  vi.stubEnv('MODE', 'production');
  render(<PageBlock {...placement} hidden><Block /></PageBlock>);
  act(() => setHiddenPageBlocksVisible(true));
  expect(screen.queryByText('Hidden section')).toBeNull();
});

it('opens the real version picker for a hidden slot and restores its visibility through Go', async () => {
  applyVersionConfig({ ...configuredVersions, Example: 'v1' });
  const Example = createVersionedComponent('Example', () => ({
    v1: { Component: () => <section>First version</section> },
    v2: { Component: () => <section>Second version</section> },
  }));
  const fetch = vi.fn(async () => Response.json({ ...placement, hidden: false }));
  vi.stubGlobal('fetch', fetch);
  renderWithLanguage(<PageBlock {...placement} hidden><Example __placement={placement} /></PageBlock>, { lang: 'ru' });
  act(() => setHiddenPageBlocksVisible(true));
  fireEvent.pointerMove(screen.getByText('First version'), { ctrlKey: true, clientX: 10, clientY: 120 });
  fireEvent.keyDown(window, { key: 'e', code: 'KeyE', ctrlKey: true });
  act(() => access.allow!());
  act(() => setHiddenPageBlocksVisible(false));
  const selector = screen.getByRole('combobox', { name: 'Версия компонента' });
  fireEvent.change(selector, { target: { value: 'v2' } });
  expect(screen.getByText('Second version')).toHaveAttribute('data-page-hidden-preview', 'true');
  const checkbox = screen.getByRole('button', { name: 'Скрыть на странице' });
  expect(checkbox).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(checkbox);
  await waitFor(() => expect(checkbox).toHaveAttribute('aria-pressed', 'false'));
  expect(screen.getByText('Second version')).not.toHaveAttribute('data-page-hidden-preview');
  fireEvent.click(screen.getByRole('button', { name: 'Закрыть выбор версии: Example' }));
  expect(screen.getByText('First version')).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith('/ui-builder/components/placements', expect.objectContaining({ method: 'PATCH' }));
});

it('hides a hidden preview after login cancellation when the routing control is off', () => {
  render(<PageBlock {...placement} hidden><Block /></PageBlock>);
  act(() => setHiddenPageBlocksVisible(true));
  fireEvent.pointerMove(screen.getByText('Hidden section'), { ctrlKey: true });
  fireEvent.keyDown(window, { key: 'e', code: 'KeyE', ctrlKey: true });
  act(() => setHiddenPageBlocksVisible(false));
  expect(screen.getByText('Hidden section')).toBeInTheDocument();
  act(() => access.trace!('access-pending-cleared'));
  expect(screen.queryByText('Hidden section')).toBeNull();
});
