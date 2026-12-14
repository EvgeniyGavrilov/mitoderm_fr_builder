import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { readSceneDefinition } from '@app/scene-animation/sceneDocument';
import { Component } from './Component';
import scene from './scene.json';

vi.mock('@app/scene-animation/ComponentScene', () => ({
  ComponentScene: (props: { height: string; instanceId: string; source: { componentId: string; version: string; sourceFile: string }; document: unknown }) => (
    <div data-testid="scene" data-height={props.height} data-instance={props.instanceId} data-source={JSON.stringify(props.source)} data-document={JSON.stringify(props.document)} />
  ),
}));

afterEach(cleanup);

it('mounts an empty full-height scene with the versioned editor source', () => {
  const view = render(<Component id="scene-instance" />);
  const section = view.container.querySelector('section')!;
  const canvas = view.getByTestId('scene');
  expect(section).toHaveAttribute('id', 'scene-instance');
  expect(canvas).toHaveAttribute('data-height', '100vh');
  expect(canvas).toHaveAttribute('data-instance', 'scene-instance');
  expect(JSON.parse(canvas.dataset.source!)).toEqual({ componentId: 'component_b6d79b303bd637757baa2071a36d8d28', version: 'v1', sourceFile: 'src/app/components/component_b6d79b303bd637757baa2071a36d8d28/v1/scene.json' });
  expect(JSON.parse(canvas.dataset.document!)).toEqual(scene);
  expect(readSceneDefinition(scene).objects).toEqual([]);
  const zone = view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!;
  expect(zone.style.display).toBe('contents');
  expect(zone.style.height).toBe('');
});
