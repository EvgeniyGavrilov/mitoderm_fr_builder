import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, ...props }: any) => <Tag {...props}>{translationKey}</Tag> }));
afterEach(cleanup);

it('renders the seventh caption with its identity and neutral layout zones', () => {
  const view = render(<Component id="renew-seventh" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'renew-seventh');
  expect(view.container.querySelector('section')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText('07 / 08')).toBeInTheDocument();
  expect(screen.getByText('CELL RENEW 1.5%')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('component_6c3c5cda5fbd84bbd6061e3a23298099.title');
  expect(screen.getByText('component_6c3c5cda5fbd84bbd6061e3a23298099.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
});
