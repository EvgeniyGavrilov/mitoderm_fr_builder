import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, ...props }: any) => <Tag {...props}>{translationKey}</Tag> }));
afterEach(cleanup);

it('renders the final caption and contact link in neutral layout zones', () => {
  const view = render(<Component id="hair-twelfth" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'hair-twelfth');
  expect(view.container.querySelector('section')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText('12 / 12')).toBeInTheDocument();
  expect(screen.getByText('EXOSIGNAL HAIR')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('component_6c38653ba7e7f0cd9ebca865b75259b9.title');
  expect(screen.getByText('component_6c38653ba7e7f0cd9ebca865b75259b9.description')).toBeInTheDocument();
  expect(screen.getByRole('link')).toHaveAttribute('href', '/#contact');
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
});
