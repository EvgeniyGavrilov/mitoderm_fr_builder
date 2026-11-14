import { applyVersionConfig } from '../versioning/versions';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { ComponentLayout, ComponentScrollZones } from './ComponentLayout';
import { VersionedComponent } from '../versioning/VersionedComponent';

beforeEach(() => applyVersionConfig({ LayoutTest: 'v1', Parent: 'v1', Item: 'v1' }));
afterEach(cleanup);
it('provides neutral zones without fixed height and avoids doubling template zones in the facade', () => {
  function Component() { return <ComponentLayout><section id="content">Content</section></ComponentLayout>; }
  const view = render(<VersionedComponent id="LayoutTest" versions={{ v1: { Component } }} componentProps={{}} showVersionControl={false} />);
  const zones = view.container.querySelectorAll<HTMLElement>('[data-component-scroll-zone]');
  expect(zones).toHaveLength(1);
  expect(zones[0].style.display).toBe('contents');
  expect(zones[0].style.height).toBe('');
  expect(document.getElementById('content')).toHaveAttribute('data-scene-node');
  expect(zones[0]).not.toHaveAttribute('data-scene-node');
});
it('gives existing implementations and nested list components independent zones', () => {
  const Child = () => <article>Item</article>;
  const Parent = () => <section>{['a', 'b'].map(id => <VersionedComponent key={id} id="Item" versions={{ v1: { Component: Child } }} componentProps={{id}} showVersionControl={false} />)}</section>;
  const view = render(<VersionedComponent id="Parent" versions={{ v1: { Component: Parent } }} componentProps={{}} showVersionControl={false} />);
  expect(view.container.querySelectorAll('[data-component-scroll-zone]')).toHaveLength(3);
});
it('allows independent list item zones and direct template rendering', () => {
  const view = render(<ComponentLayout><section><ComponentScrollZones><article /></ComponentScrollZones></section></ComponentLayout>);
  expect(view.container.querySelectorAll('[data-component-scroll-zone]')).toHaveLength(2);
});
