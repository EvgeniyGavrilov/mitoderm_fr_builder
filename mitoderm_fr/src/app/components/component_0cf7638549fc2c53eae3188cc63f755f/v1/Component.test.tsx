import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, ...props }: any) => <Tag {...props}>{translationKey}</Tag> }));
afterEach(cleanup);

it('renders the second caption with its identity and neutral layout zones', () => {
  const view = render(<Component id="renew-second" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'renew-second');
  expect(view.container.querySelector('section')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText('02 / 08')).toBeInTheDocument();
  expect(screen.getByText('CELL RENEW 1.5%')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('component_0cf7638549fc2c53eae3188cc63f755f.title');
  expect(screen.getByText('component_0cf7638549fc2c53eae3188cc63f755f.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
});
