import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, ...props }: any) => <Tag {...props}>{translationKey}</Tag> }));
afterEach(cleanup);

it('renders the eighth caption and links to product details at the top of the page', () => {
  const view = render(<Component id="renew-eighth" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'renew-eighth');
  expect(view.container.querySelector('section')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText('08 / 08')).toBeInTheDocument();
  expect(screen.getByText('CELL RENEW 1.5%')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('component_d3456b59c3c25427b17f12f869967fca.title');
  expect(screen.getByText('component_d3456b59c3c25427b17f12f869967fca.description')).toBeInTheDocument();
  expect(screen.getByRole('link')).toHaveAttribute('href', '#');
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
});
