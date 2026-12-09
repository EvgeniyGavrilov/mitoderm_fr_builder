import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@i18n/i18n';
import { Component } from './Component';
vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, prefix, suffix, ...props }: any) => <Tag {...props}>{prefix}{translationKey}{suffix}</Tag> }));
afterEach(cleanup);
it('renders frame 1 without scroll handlers and retains its layout', () => {
  const view = render(<LanguageProvider><Component id="frame-1" /></LanguageProvider>);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'frame-1');
  expect(screen.getByText('01 / 08')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Exonad1.title');
  expect(screen.getByText('Exonad1.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  expect(view.container.querySelectorAll('button, a')).toHaveLength(0);
  const actions = view.container.querySelector('.exonad-shot-1__actions')!;
  expect(actions.children[0]).toHaveTextContent('↓Exonad1.process');
  expect(actions.children[1]).toHaveTextContent('←Exonad1.open');
});
