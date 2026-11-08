import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';
vi.mock('@app/scene-animation/ComponentScene', () => ({ ComponentScene: ({ instanceId }: { instanceId?: string }) => <div data-testid="canvas" data-instance={instanceId} /> }));
afterEach(cleanup);
it('connects its own 3D canvas and preserves the section anchor', () => {
  const view = render(<Component id="product-scene" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'product-scene');
  expect(screen.getByTestId('canvas')).toHaveAttribute('data-instance', 'product-scene');
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
