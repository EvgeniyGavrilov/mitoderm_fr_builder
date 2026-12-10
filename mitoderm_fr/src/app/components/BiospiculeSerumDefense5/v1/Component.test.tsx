import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@i18n/i18n';
import { Component } from './Component';
import { dictionary } from './Component.dict';
vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, prefix, suffix, ...props }: any) => <Tag {...props}>{prefix}{translationKey}{suffix}</Tag> }));
afterEach(cleanup);
it('renders the section with its translated content and neutral zones', () => {
  const view = render(<LanguageProvider><Component id="test-frame" /></LanguageProvider>);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'test-frame');
  expect(screen.getByText('05 / 08')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('BiospiculeSerumDefense5.title');
  expect(screen.getByText('BiospiculeSerumDefense5.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  expect(dictionary['BiospiculeSerumDefense5.title']).toBeDefined();
  expect(dictionary['BiospiculeSerumDefense5.description']).toBeDefined();
});
