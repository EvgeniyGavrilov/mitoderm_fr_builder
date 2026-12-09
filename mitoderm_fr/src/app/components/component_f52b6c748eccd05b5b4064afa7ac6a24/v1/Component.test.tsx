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

it('keeps content synchronized with scrolling without smoothing', () => {
  expect(readSceneDefinition(scene).video?.contentSmoothingMs).toBe(0);
});

it('connects an empty scene to this component version and keeps neutral layout zones', () => {
  const view = render(<Component id="scene-instance" />);
  const canvas = screen.getByTestId('scene');
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'scene-instance');
  expect(canvas).toHaveAttribute('data-instance', 'scene-instance');
  expect(canvas).toHaveAttribute('data-height', '100vh');
  expect(JSON.parse(canvas.getAttribute('data-source')!)).toEqual({
    componentId: 'component_f52b6c748eccd05b5b4064afa7ac6a24', version: 'v1',
    sourceFile: 'src/app/components/component_f52b6c748eccd05b5b4064afa7ac6a24/v1/scene.json',
  });
  expect(JSON.parse(canvas.getAttribute('data-document')!)).toEqual(scene);
  expect(readSceneDefinition(scene).objects).toEqual([]);
  for (const selector of ['[data-component-scroll-zone]', '[data-component-content-zone]']) {
    const zone = view.container.querySelector<HTMLElement>(selector)!;
    expect(zone.style.display).toBe('contents');
    expect(zone.style.height).toBe('');
  }
});
