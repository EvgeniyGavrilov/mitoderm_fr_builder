import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, ...props }: any) => <Tag {...props}>{translationKey}</Tag> }));
afterEach(cleanup);

it('renders the second caption with its identity and neutral layout zones', () => {
  const view = render(<Component id="hair-second" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'hair-second');
  expect(view.container.querySelector('section')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText('02 / 12')).toBeInTheDocument();
  expect(screen.getByText('EXOSIGNAL HAIR')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('ExosignalHair2.title');
  expect(screen.getByText('ExosignalHair2.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
});
