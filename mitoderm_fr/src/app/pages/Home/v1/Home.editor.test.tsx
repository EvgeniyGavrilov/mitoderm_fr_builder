import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Home } from '../index';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { getDictionary } from '@i18n/dictionaries';
import { setHiddenPageBlocksVisible } from '@app/versioning/pageVisibility';

vi.mock('./components-list.json', () => ({ default: [
  { key: 'hero', componentId: 'Hero', label: 'Hero', props: {}, hidden: true },
] }));
vi.mock('@app/auth/access', () => ({ requestEditAccess: (allow: () => void) => allow() }));

beforeEach(() => {
  vi.stubEnv('MODE', 'versions');
  vi.stubGlobal('PointerEvent', MouseEvent);
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: 600, left: 0, right: 900, width: 900, height: 600 } as DOMRect);
});
afterEach(() => {
  act(() => setHiddenPageBlocksVisible(false));
  vi.unstubAllEnvs();
});

it('selects the hidden Hero page slot when Ctrl+E is pressed over its nested ProductSpotlight', async () => {
  const fetch = vi.fn(async () => Response.json({ sourceFile: 'src/app/pages/Home/v1/components-list.json', blockKey: 'hero', componentId: 'Hero', hidden: false }));
  vi.stubGlobal('fetch', fetch);
  renderWithLanguage(<Home />);
  const alt = getDictionary()['hero.imagealt'].en;
  expect(screen.queryByAltText(alt)).toBeNull();
  act(() => setHiddenPageBlocksVisible(true));
  const image = screen.getByAltText(alt);
  fireEvent.pointerMove(image, { ctrlKey: true });
  fireEvent.keyDown(window, { key: 'e', code: 'KeyE', ctrlKey: true });
  expect(screen.getByRole('combobox', { name: 'Component' })).toHaveValue('Hero');
  const checkbox = screen.getByRole('button', { name: 'Hide on page' });
  expect(checkbox).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Remove from page' })).toBeInTheDocument();
  act(() => setHiddenPageBlocksVisible(false));
  expect(checkbox).toBeInTheDocument();
  fireEvent.click(checkbox);
  await waitFor(() => expect(checkbox).toHaveAttribute('aria-pressed', 'false'));
  expect(fetch).toHaveBeenCalledWith('/ui-builder/components/placements', expect.objectContaining({ method: 'PATCH',
    body: JSON.stringify({ componentId: 'Hero', placement: { sourceFile: 'src/app/pages/Home/v1/components-list.json', blockKey: 'hero', expectedVersion: '' }, expectedHidden: true, hidden: false }),
  }));
  fireEvent.click(screen.getByRole('button', { name: 'Close version selection: Hero' }));
  expect(image).toBeInTheDocument();
  // Once restored, ordinary nested-component editing remains available.
  fireEvent.pointerMove(image, { ctrlKey: true });
  fireEvent.keyDown(window, { key: 'e', code: 'KeyE', ctrlKey: true });
  expect(screen.getByRole('combobox', { name: 'Component version: ProductSpotlight' })).toBeInTheDocument();
});
