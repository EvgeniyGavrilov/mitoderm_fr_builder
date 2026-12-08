import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, ...props }: any) => <Tag {...props}>{translationKey}</Tag> }));
afterEach(cleanup);

it('renders the eighth caption with its identity and neutral layout zones', () => {
  const view = render(<Component id="hair-eighth" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'hair-eighth');
  expect(view.container.querySelector('section')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText('08 / 12')).toBeInTheDocument();
  expect(screen.getByText('EXOSIGNAL HAIR')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('component_9e29e6784ed989ce932bbbb81b8ba6fb.title');
  expect(screen.getByText('component_9e29e6784ed989ce932bbbb81b8ba6fb.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
});
