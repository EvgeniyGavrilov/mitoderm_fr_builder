import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { applyVersionConfig } from '@app/versioning/versions';
import configuredVersions from '@app/versioning/component-versions.json';
import { createVersionedComponent } from '@app/versioning/VersionedComponent';
import { ComponentAnchors } from './ComponentAnchors';
import { targetSelector, resolvePageTarget } from './targets';
afterEach(cleanup);
beforeEach(() => applyVersionConfig({ ...configuredVersions, AnchorTest: 'v1', AnchorItem: 'v1' }));
const Block = createVersionedComponent('AnchorTest', () => ({
  v1: { Component: ({ name }: { name: string }) => <section aria-label={name}>{name}</section> },
  v2: { Component: ({ name }: { name: string }) => <article aria-label={name}>{name}</article> },
}));
it('marks every component in public mode and keeps placement identity across reorder, version change and remount', async () => {
  const page = (items: string[], version = 'v1') => <div data-testid="grid" style={{ display: 'grid' }}>{items.map(key => <Block key={key} name={key} __placement={{ sourceFile: 'page.json', blockKey: key, componentId: 'AnchorTest', version }} />)}</div>;
  const view = render(page(['first', 'second']));
  const first = screen.getByLabelText('first'), selector = targetSelector(first)!;
  expect(selector).toContain('data-scene-node');
  expect(first.parentElement).toHaveAttribute('data-component-content-zone');
  const zone = first.parentElement!.parentElement!;
  expect(zone.style.display).toBe('contents');
  expect(zone.parentElement).toBe(screen.getByTestId('grid'));
  expect(first.getAttribute('data-scene-node')).not.toBe(screen.getByLabelText('second').getAttribute('data-scene-node'));
  view.rerender(page(['second', 'first'], 'v2'));
  await act(async () => {});
  expect(resolvePageTarget(selector)).toBe(screen.getByLabelText('first'));
  expect(resolvePageTarget(selector).tagName).toBe('ARTICLE');
  view.unmount(); render(page(['first', 'second']));
  expect(resolvePageTarget(selector)).toBe(screen.getByLabelText('first'));
});
it('supports keyed component lists without leaking internal keys into the implementation', () => {
  const Item = createVersionedComponent('AnchorItem', () => ({ v1: { Component: ({ item, ...rest }: { item: { id: string }; __sceneKey?: string }) => <div data-testid={item.id} data-leaked={String(rest.__sceneKey)} /> } }));
  const view = render(<><Item item={{ id: 'a' }} /><Item item={{ id: 'b' }} __sceneKey="custom-b" /></>);
  const a = targetSelector(screen.getByTestId('a'))!, b = targetSelector(screen.getByTestId('b'))!;
  expect(a).not.toBe(b); expect(screen.getByTestId('b')).toHaveAttribute('data-leaked', 'undefined');
  view.rerender(<><Item item={{ id: 'b' }} __sceneKey="custom-b" /><Item item={{ id: 'a' }} /></>);
  expect(resolvePageTarget(a)).toBe(screen.getByTestId('a'));
});
it('refreshes fragment roots when a keyed list changes internally, and cleans up removed roots', async () => {
  const page = (ids: string[]) => <ComponentAnchors componentId="FragmentList" identity="list">{ids.map(id => <section data-scene-item={id} key={id}>{id}</section>)}</ComponentAnchors>;
  const view = render(page(['a', 'b']));
  const node = screen.getByText('b'), marker = node.getAttribute('data-scene-node');
  view.rerender(page(['b', 'a', 'c']));
  await act(async () => {});
  expect(screen.getByText('b')).toHaveAttribute('data-scene-node', marker);
  expect(screen.getByText('c')).toHaveAttribute('data-scene-node');
  view.rerender(page(['a'])); await act(async () => {});
  expect(node).not.toHaveAttribute('data-scene-node');
});
