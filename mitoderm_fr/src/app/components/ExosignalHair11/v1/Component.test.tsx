import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, ...props }: any) => <Tag {...props}>{translationKey}</Tag> }));
afterEach(cleanup);

it('renders the eleventh caption with its identity and neutral layout zones', () => {
  const view = render(<Component id="hair-eleventh" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'hair-eleventh');
  expect(view.container.querySelector('section')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText('11 / 12')).toBeInTheDocument();
  expect(screen.getByText('EXOSIGNAL HAIR')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('ExosignalHair11.title');
  expect(screen.getByText('ExosignalHair11.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
});
