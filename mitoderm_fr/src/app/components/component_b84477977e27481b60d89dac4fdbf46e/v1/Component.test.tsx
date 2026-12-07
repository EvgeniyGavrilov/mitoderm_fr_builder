import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, ...props }: any) => <Tag {...props}>{translationKey}</Tag> }));
afterEach(cleanup);

it('renders the third caption with its identity and neutral layout zones', () => {
  const view = render(<Component id="renew-third" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'renew-third');
  expect(view.container.querySelector('section')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText('03 / 08')).toBeInTheDocument();
  expect(screen.getByText('CELL RENEW 1.5%')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('component_b84477977e27481b60d89dac4fdbf46e.title');
  expect(screen.getByText('component_b84477977e27481b60d89dac4fdbf46e.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
});
