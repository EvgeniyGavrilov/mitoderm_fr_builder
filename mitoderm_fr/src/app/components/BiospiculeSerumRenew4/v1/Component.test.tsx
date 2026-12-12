import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, ...props }: any) => <Tag {...props}>{translationKey}</Tag> }));
afterEach(cleanup);

it('renders the fourth caption with its identity and neutral layout zones', () => {
  const view = render(<Component id="renew-fourth" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'renew-fourth');
  expect(view.container.querySelector('section')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText('04 / 08')).toBeInTheDocument();
  expect(screen.getByText('CELL RENEW 1.5%')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('BiospiculeSerumRenew4.title');
  expect(screen.getByText('BiospiculeSerumRenew4.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
});
