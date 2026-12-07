import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';
import scene from './scene.json';
import { readSceneDefinition } from '@app/scene-animation/sceneDocument';

vi.mock('@app/scene-animation/ComponentScene', () => ({
  ComponentScene: (props: { document: unknown; instanceId?: string; height?: string; source: { componentId: string; version: string; sourceFile: string } }) =>
    <div data-testid="scene" data-instance={props.instanceId} data-height={props.height} data-source={JSON.stringify(props.source)} data-document={JSON.stringify(props.document)} />,
}));

afterEach(cleanup);

it('connects the empty scene to the editor with the component version and instance', () => {
  const view = render(<Component id="scene-instance" />);
  const canvas = screen.getByTestId('scene');
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'scene-instance');
  expect(canvas).toHaveAttribute('data-instance', 'scene-instance');
  expect(canvas).toHaveAttribute('data-height', '100vh');
  expect(JSON.parse(canvas.getAttribute('data-source')!)).toEqual({
    componentId: 'component_05e1cd9c8aa289a51ea86811c05410fa',
    version: 'v1',
    sourceFile: 'src/app/components/component_05e1cd9c8aa289a51ea86811c05410fa/v1/scene.json',
  });
  expect(JSON.parse(canvas.getAttribute('data-document')!)).toEqual(scene);
  expect(readSceneDefinition(scene).objects).toEqual([]);
  const zone = view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!;
  expect(zone.style.display).toBe('contents');
  expect(zone.style.height).toBe('');
});
