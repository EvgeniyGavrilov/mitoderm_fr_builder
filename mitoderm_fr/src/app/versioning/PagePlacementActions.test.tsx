import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { PageBlock } from './PageBlock';
import { setHiddenPageBlocksVisible } from './pageVisibility';
import { PagePlacementActions } from './PagePlacementActions';

const placement = { sourceFile: 'src/app/pages/Test/v1/components-list.json', blockKey: 'second-instance', componentId: 'Footer', version: 'v2' };
const response = (extra: Record<string, unknown>) => Response.json({ sourceFile: placement.sourceFile, blockKey: placement.blockKey, componentId: placement.componentId, ...extra });
function mount() {
  vi.stubEnv('MODE', 'versions');
  return renderWithLanguage(<PageBlock {...placement}><PagePlacementActions placement={placement} /><section>Placed content</section></PageBlock>, { lang: 'ru' });
}
afterEach(() => {
  act(() => setHiddenPageBlocksVisible(false));
  vi.unstubAllEnvs();
});

it('persists visibility only after success and can restore the same slot while hidden blocks are shown', async () => {
  let resolve!: (response: Response) => void;
  const fetch = vi.fn((_url: RequestInfo | URL, _init?: RequestInit) => new Promise<Response>(done => { resolve = done; }));
  vi.stubGlobal('fetch', fetch);
  mount();
  act(() => setHiddenPageBlocksVisible(true));
  const checkbox = screen.getByRole('button', { name: 'Скрыть на странице' });
  fireEvent.click(checkbox);
  expect(checkbox).toHaveAttribute('aria-pressed', 'false');
  expect(checkbox).toBeDisabled();
  fireEvent.click(checkbox);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith('/ui-builder/components/placements', expect.objectContaining({ method: 'PATCH' }));
  expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ componentId: 'Footer', placement: { sourceFile: placement.sourceFile, blockKey: placement.blockKey, expectedVersion: 'v2' }, expectedHidden: false, hidden: true });
  resolve(response({ hidden: true }));
  await waitFor(() => expect(checkbox).toHaveAttribute('aria-pressed', 'true'));
  fireEvent.click(checkbox);
  resolve(response({ hidden: false }));
  await waitFor(() => expect(checkbox).toHaveAttribute('aria-pressed', 'false'));
  act(() => setHiddenPageBlocksVisible(false));
  expect(screen.getByText('Placed content')).toBeInTheDocument();
});

it('requires confirmation and removes only the chosen placement', async () => {
  const fetch = vi.fn(async () => response({ deleted: true }));
  vi.stubGlobal('fetch', fetch);
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Удалить со страницы' }));
  expect(screen.getByRole('dialog', { name: 'Подтверждение удаления со страницы' }).closest('.page-placement-actions')).toBeNull();
  expect(screen.getByRole('button', { name: 'Удалить со страницы' })).toHaveAttribute('aria-expanded', 'true');
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
  expect(screen.getByText('Placed content')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Удалить со страницы' }));
  fireEvent.click(screen.getByRole('button', { name: 'Подтвердить удаление со страницы' }));
  await waitFor(() => expect(screen.queryByText('Placed content')).toBeNull());
  expect(fetch).toHaveBeenCalledWith('/ui-builder/components/placements', expect.objectContaining({ method: 'DELETE', body: JSON.stringify({ componentId: 'Footer', placement: { sourceFile: placement.sourceFile, blockKey: placement.blockKey, expectedVersion: 'v2' }, expectedHidden: false }) }));
});

it.each(['server', 'mismatched-response'])('keeps the placement on %s failure and allows retry', async kind => {
  const fetch = vi.fn(async () => kind === 'server' ? new Response('Conflict', { status: 409 }) : response({ hidden: true, blockKey: 'wrong' }));
  vi.stubGlobal('fetch', fetch);
  mount();
  const checkbox = screen.getByRole('button', { name: 'Скрыть на странице' });
  fireEvent.click(checkbox);
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(checkbox).toHaveAttribute('aria-pressed', 'false');
  expect(checkbox).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Удалить со страницы' }));
  fireEvent.click(screen.getByRole('button', { name: 'Подтвердить удаление со страницы' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Подтвердить удаление со страницы' })).toBeEnabled());
  expect(screen.getByText('Placed content')).toBeInTheDocument();
});
