import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';
vi.mock('@app/scene-animation/ComponentScene', () => ({ ComponentScene: ({ instanceId, height }: { instanceId?: string; height?: string | number }) => <div data-testid="canvas" data-instance={instanceId} style={{ height }} /> }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it('connects its own 3D canvas and preserves the section anchor', () => {
  const view = render(<Component id="product-scene" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'product-scene');
  expect(screen.getByTestId('canvas')).toHaveAttribute('data-instance', 'product-scene');
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
it('fixes the section and scene height in pixels and ignores browser chrome resize', () => {
  vi.stubGlobal('innerHeight', 800);
  const view = render(<Component />);
  expect(view.container.querySelector('section')).toHaveStyle({ height: '800px' });
  expect(screen.getByTestId('canvas')).toHaveStyle({ height: '800px' });
  vi.stubGlobal('innerHeight', 700); fireEvent.resize(window);
  expect(view.container.querySelector('section')).toHaveStyle({ height: '800px' });
  expect(screen.getByTestId('canvas')).toHaveStyle({ height: '800px' });
});
