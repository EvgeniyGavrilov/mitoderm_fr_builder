import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';
import { dictionary } from './Component.dict';

vi.mock('@app/versioning/EditableText', () => ({
  EditableText: ({ as: Tag = 'span', translationKey, suffix, ...props }: any) =>
    <Tag {...props}>{dictionary[translationKey as keyof typeof dictionary].ru}{suffix}</Tag>,
}));
afterEach(cleanup);

it('renders the translated scene anchor and preserves neutral layout zones', () => {
  const view = render(<Component id="scene-intro" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'scene-intro');
  expect(screen.getByText('MITODERM / BIOSPICULE SYSTEM')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Biospicule' })).toHaveAttribute('dir', 'ltr');
  expect(screen.getByText('Три сыворотки Biospicule и завершающий крем')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Подобрать средство' })).toHaveAttribute('href', '#line-biospicule');
  for (const zone of view.container.querySelectorAll<HTMLElement>('[data-component-scroll-zone], [data-component-content-zone]')) {
    expect(zone.style.display).toBe('contents');
    expect(zone.style.height).toBe('');
  }
});
