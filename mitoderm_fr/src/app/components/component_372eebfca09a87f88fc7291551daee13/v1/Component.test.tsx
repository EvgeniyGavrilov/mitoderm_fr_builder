import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, ...props }: any) => <Tag {...props}>{translationKey}</Tag> }));
afterEach(cleanup);

it('renders the seventh caption with its identity and neutral layout zones', () => {
  const view = render(<Component id="hair-seventh" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'hair-seventh');
  expect(view.container.querySelector('section')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText('07 / 12')).toBeInTheDocument();
  expect(screen.getByText('EXOSIGNAL HAIR')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('component_372eebfca09a87f88fc7291551daee13.title');
  expect(screen.getByText('component_372eebfca09a87f88fc7291551daee13.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
});
