import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';
import { dictionary } from './Component.dict';

const sceneProps = vi.hoisted(() => vi.fn());
vi.mock('@app/scene-animation/ComponentScene', () => ({
  ComponentScene: (props: unknown) => { sceneProps(props); return <div data-testid="scene" />; },
}));
vi.mock('@app/versioning/EditableText', () => ({
  EditableText: ({ as: Tag = 'span', translationKey, suffix, ...props }: any) =>
    <Tag {...props}>{dictionary[translationKey as keyof typeof dictionary].ru}{suffix}</Tag>,
}));
afterEach(() => { cleanup(); sceneProps.mockClear(); });

it('renders a slide without a scene or sized layout zones', () => {
  const view = render(<Component id="scene-intro" />);
  expect(view.container.querySelector('section')?.id).toBe('scene-intro');
  expect(screen.getByRole('heading', { name: 'Biospicule' })).toBeInTheDocument();
  expect(screen.getByText('От морского рифа к микромиру спикул')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Выбрать средство' })).toHaveAttribute('href', '#line-biospicule');
  expect(sceneProps).not.toHaveBeenCalled();
  expect(view.container.querySelector('canvas')).not.toBeInTheDocument();
  for (const selector of ['[data-component-scroll-zone]', '[data-component-content-zone]']) {
    const zone = view.container.querySelector<HTMLElement>(selector)!;
    expect(zone.style.display).toBe('contents');
    expect(zone.style.height).toBe('');
  }
});
