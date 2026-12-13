import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@i18n/i18n';
import type { ReactElement } from 'react';
function mount(ui: ReactElement) {
  localStorage.setItem('mitoderm-lang', 'ru');
  return render(ui, { wrapper: LanguageProvider });
}
import { PageBlock } from './PageBlock';
import { PagePlacementActions } from './PagePlacementActions';
import { usePageOrder } from './pageOrder';

const sourceFile = 'src/app/pages/Test/v1/components-list.json';
const initial = [{ key: 'first', componentId: 'Footer', version: 'v2' }, { key: 'second', componentId: 'Footer', version: 'v1' }, { key: 'last', componentId: 'Other' }];
function Fixture({ blocks = initial, disabled = false }: { blocks?: typeof initial; disabled?: boolean }) {
  const [ordered, order] = usePageOrder(blocks);
  return <>{ordered.map((block, index) => <PageBlock key={block.key} sourceFile={sourceFile} blockKey={block.key} order={order}>
    <section aria-label={block.key}>
      <input aria-label={`Value ${block.key}`} defaultValue={block.key} />
      <span data-testid="next">{ordered[index + 1]?.key ?? 'end'}</span>
      <PagePlacementActions disabled={disabled} placement={{ sourceFile, blockKey: block.key, componentId: block.componentId, version: block.version }} />
    </section>
  </PageBlock>)}</>;
}
const keys = () => screen.getAllByRole('region').map(region => region.getAttribute('aria-label'));
const button = (key: string, name: string) => within(screen.getByRole('region', { name: key })).getByRole('button', { name });
const success = (order: string[], blockKey = 'first', direction = 'down') => Response.json({ sourceFile, blockKey, componentId: 'Footer', direction, order });
afterEach(() => { vi.unstubAllGlobals(); });

it('disables boundary arrows, waits for persistence, reorders without remounting and updates neighbours', async () => {
  let resolve!: (response: Response) => void;
  const fetch = vi.fn((_url: RequestInfo | URL, _init?: RequestInit) => new Promise<Response>(done => { resolve = done; }));
  vi.stubGlobal('fetch', fetch);
  mount(<Fixture />);
  expect(button('first', 'Переместить вверх')).toBeDisabled();
  expect(button('last', 'Переместить вниз')).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Value first'), { target: { value: 'keep user input' } });
  fireEvent.click(button('first', 'Переместить вниз'));
  expect(keys()).toEqual(['first', 'second', 'last']);
  expect(button('first', 'Переместить вниз')).toBeDisabled();
  fireEvent.click(button('first', 'Переместить вниз'));
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith('/ui-builder/components/placements/move', expect.objectContaining({ method: 'PATCH' }));
  expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ componentId: 'Footer', placement: { sourceFile, blockKey: 'first', expectedVersion: 'v2' }, expectedHidden: false, expectedOrder: ['first', 'second', 'last'], direction: 'down' });
  await act(async () => resolve(success(['second', 'first', 'last'])));
  expect(keys()).toEqual(['second', 'first', 'last']);
  expect(screen.getByLabelText('Value first')).toHaveValue('keep user input');
  expect(within(screen.getByRole('region', { name: 'second' })).getByTestId('next')).toHaveTextContent('first');
  expect(button('second', 'Переместить вверх')).toBeDisabled();
  fireEvent.click(button('first', 'Переместить вверх'));
  expect(JSON.parse(String(fetch.mock.calls[1][1]?.body)).expectedOrder).toEqual(['second', 'first', 'last']);
  await act(async () => resolve(success(['first', 'second', 'last'], 'first', 'up')));
  expect(keys()).toEqual(['first', 'second', 'last']);
});

it.each(['conflict', 'wrong-order', 'wrong-block', 'network'])('preserves order and offers retry after %s', async kind => {
  const fetch = vi.fn(async () => {
    if (kind === 'network') throw new Error('offline');
    if (kind === 'conflict') return new Response('', { status: 409 });
    return success(kind === 'wrong-order' ? ['last', 'second', 'first'] : ['second', 'first', 'last'], kind === 'wrong-block' ? 'second' : 'first');
  });
  vi.stubGlobal('fetch', fetch);
  mount(<Fixture />);
  fireEvent.click(button('first', 'Переместить вниз'));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(keys()).toEqual(['first', 'second', 'last']);
  expect(button('first', 'Переместить вниз')).toBeEnabled();
  fetch.mockImplementation(async () => success(['second', 'first', 'last']));
  fireEvent.click(button('first', 'Переместить вниз'));
  await waitFor(() => expect(keys()).toEqual(['second', 'first', 'last']));
});

it('does not allow moves during an unconfirmed replacement or for a single block', () => {
  const { rerender } = mount(<Fixture disabled />);
  expect(button('first', 'Переместить вниз')).toBeDisabled();
  rerender(<Fixture blocks={initial.slice(0, 1)} />);
  expect(button('first', 'Переместить вверх')).toBeDisabled();
  expect(button('first', 'Переместить вниз')).toBeDisabled();
});

it('accepts authoritative HMR changes and ignores a late response from an older composition', async () => {
  let resolve!: (response: Response) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(done => { resolve = done; })));
  const { rerender } = mount(<Fixture />);
  fireEvent.click(button('first', 'Переместить вниз'));
  rerender(<Fixture blocks={[initial[2], initial[0], initial[1]]} />);
  expect(keys()).toEqual(['last', 'first', 'second']);
  await act(async () => resolve(success(['second', 'first', 'last'])));
  expect(keys()).toEqual(['last', 'first', 'second']);
});
