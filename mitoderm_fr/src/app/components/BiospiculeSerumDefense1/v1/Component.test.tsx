import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@i18n/i18n';
import { Component } from './Component';
import { dictionary } from './Component.dict';
vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, prefix, suffix, ...props }: any) => <Tag {...props}>{prefix}{translationKey}{suffix}</Tag> }));
afterEach(cleanup);
it('renders the section with its translated content and neutral zones', () => {
  const view = render(<LanguageProvider><Component id="test-frame" /></LanguageProvider>);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'test-frame');
  expect(screen.getByText('01 / 08')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('BiospiculeSerumDefense1.title');
  expect(screen.getByText('BiospiculeSerumDefense1.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  expect(dictionary['BiospiculeSerumDefense1.title']).toBeDefined();
  expect(dictionary['BiospiculeSerumDefense1.description']).toBeDefined();
});

it('opens contact and moves to the next section when it exists', () => {
  const scroll = vi.fn();
  const target = document.createElement('div');
  target.dataset.defenseShot = '2';
  target.scrollIntoView = scroll;
  document.body.appendChild(target);
  try {
    render(<LanguageProvider><Component /></LanguageProvider>);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/#contact');
    expect(screen.getByRole('button', { name: /BiospiculeSerumDefense1.process/ }).firstChild).toHaveTextContent('↓');
    fireEvent.click(screen.getByRole('button', { name: /BiospiculeSerumDefense1.process/ }));
    expect(scroll).toHaveBeenCalledOnce();
  } finally { target.remove(); }
});
