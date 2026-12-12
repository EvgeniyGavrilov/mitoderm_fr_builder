import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, suffix, ...props }: any) => <Tag {...props}>{translationKey}{suffix}</Tag> }));
afterEach(cleanup);

it('renders the copied caption and navigates to the next screen', () => {
  const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
  const view = render(<Component id="renew-intro" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'renew-intro');
  expect(screen.getByRole('heading')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByText('01 / 08')).toBeInTheDocument();
  expect(screen.getByRole('link')).toHaveAttribute('href', '#contact');
  fireEvent.click(screen.getByRole('button'));
  expect(scrollBy).toHaveBeenCalledWith({ top: window.innerHeight, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  scrollBy.mockRestore();
});
