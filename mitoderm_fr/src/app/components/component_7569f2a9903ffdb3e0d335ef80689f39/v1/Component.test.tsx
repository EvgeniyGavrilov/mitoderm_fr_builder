import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';
import scene from './scene.json';
import { readSceneDefinition } from '@app/scene-animation/sceneDocument';
import blocks from '@app/pages/ProductExosignalHair/v1/components-list.json';

vi.mock('@app/scene-animation/ComponentScene', () => ({
  ComponentScene: (props: { document: unknown; instanceId?: string; height?: string; onReadyChange?(ready: boolean): void; source: { componentId: string; version: string; sourceFile: string } }) =>
    <div data-testid="scene" data-instance={props.instanceId} data-height={props.height} data-source={JSON.stringify(props.source)} data-document={JSON.stringify(props.document)}><button onClick={() => props.onReadyChange?.(true)}>Ready</button></div>,
}));

afterEach(cleanup);

it('enables the configured video scene outside the editor', () => {
  const revision = readSceneDefinition(scene);
  expect(revision.runtimeEnabled).toBe(true);
  expect(revision.video?.enabled).toBe(true);
  expect(revision.video?.src).toMatch(/^\.\/media\/.+\.mp4$/);
});

it('connects every page menu item to its matching video anchor', () => {
  const menu = blocks.find(block => block.componentId === 'SceneNavMenu')!;
  const props = menu.props as { id: string; sceneSelector: string; items: { id: string; selector: string }[] };
  const anchors = readSceneDefinition(scene).video!.anchors;
  expect(props.sceneSelector).toBe('#exosignal-hair-scene');
  expect(props.items).toHaveLength(12);
  expect(anchors).toHaveLength(12);
  anchors.forEach((anchor, index) => {
    expect(anchor.selector).toBe(props.items[index].selector);
    expect(anchor.navigation?.selector).toBe(`#${props.id} [data-anchor-id="${props.items[index].id}"]`);
  });
});

it('connects an empty scene to this component version and keeps neutral layout zones', () => {
  const view = render(<Component id="scene-instance" />);
  const canvas = screen.getByTestId('scene');
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'scene-instance');
  expect(view.container.querySelector('section')).toHaveAttribute('data-readiness-provider', 'scene');
  expect(view.container.querySelector('section')).toHaveAttribute('data-ready', 'false');
  fireEvent.click(screen.getByRole('button', { name: 'Ready' }));
  expect(view.container.querySelector('section')).toHaveAttribute('data-ready', 'true');
  expect(canvas).toHaveAttribute('data-instance', 'scene-instance');
  expect(canvas).toHaveAttribute('data-height', '100vh');
  expect(JSON.parse(canvas.getAttribute('data-source')!)).toEqual({
    componentId: 'component_7569f2a9903ffdb3e0d335ef80689f39', version: 'v1',
    sourceFile: 'src/app/components/component_7569f2a9903ffdb3e0d335ef80689f39/v1/scene.json',
  });
  expect(JSON.parse(canvas.getAttribute('data-document')!)).toEqual(scene);
  expect(readSceneDefinition(scene).objects).toEqual([]);
  for (const selector of ['[data-component-scroll-zone]', '[data-component-content-zone]']) {
    const zone = view.container.querySelector<HTMLElement>(selector)!;
    expect(zone.style.display).toBe('contents');
    expect(zone.style.height).toBe('');
  }
});
