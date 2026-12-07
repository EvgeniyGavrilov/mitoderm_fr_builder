import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component as Intro } from '@components/Intro';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { editorFetch } from '@app/auth/api';
import { emptyLayer } from './document';

vi.mock('./catalog', () => ({ bundledLayer: () => ({ schemaVersion: 1, enabled: false, areas: [] }) }));
vi.mock('@app/auth/access', () => ({ requestEditAccess: (allow: () => void) => allow() }));
vi.mock('@app/auth/api', async original => ({ ...await original<typeof import('@app/auth/api')>(), editorFetch: vi.fn() }));
afterEach(() => vi.unstubAllEnvs());

it('opens link settings from the public Intro toolbar and saves areas for Intro/v1', async () => {
  vi.stubEnv('MODE', 'versions'); vi.stubEnv('DEV', true);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 400));
  const saved = { componentId: 'Intro', version: 'v1', revision: 'a'.repeat(64), exists: false, document: emptyLayer() };
  vi.mocked(editorFetch).mockImplementation(async (_path, options) => {
    if (options?.method === 'PATCH') {
      const payload = JSON.parse(String(options.body));
      expect(payload.componentId).toBe('Intro'); expect(payload.version).toBe('v1');
      saved.document = payload.document; saved.exists = true;
    }
    return Response.json(saved);
  });
  const view = renderWithLanguage(<Intro />, { lang: 'ru' });
  fireEvent.pointerMove(view.target.querySelector('section')!, { ctrlKey: true });
  fireEvent.keyDown(window, { key: 'e', code: 'KeyE', ctrlKey: true });
  expect(editorFetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Настроить области' }));
  const enabled = screen.getByRole('checkbox', { name: 'Использовать области ссылок' });
  await waitFor(() => expect(enabled).toBeEnabled());
  fireEvent.click(enabled);
  const panel = screen.getByRole('dialog', { name: 'Области ссылок: Intro/v1' });
  fireEvent.click(within(panel).getByRole('button', { name: 'Добавить область' }));
  fireEvent.change(within(panel).getByLabelText('Название области'), { target: { value: 'Коллекция' } });
  fireEvent.change(within(panel).getByLabelText('Ссылка области'), { target: { value: '#collection' } });
  fireEvent.click(within(panel).getByRole('button', { name: 'Сохранить области' }));
  await screen.findByText('Области сохранены');
  expect(saved.document.areas[0].href).toBe('#collection');
  expect(saved.document.enabled).toBe(true);
  await waitFor(() => expect(document.querySelector('[data-link-areas-owner="Intro/v1"]')).not.toBeNull());
  const overlay = document.querySelector('[data-link-areas-owner="Intro/v1"]')!;
  expect(overlay).toHaveStyle({ left: '0px', top: '0px', width: '800px', height: '400px' });
  fireEvent.click(screen.getByRole('button', { name: 'Закрыть выбор версии: Intro' }));
  expect(screen.queryByRole('dialog', { name: 'Области ссылок: Intro/v1' })).toBeNull();
  expect(within(overlay as HTMLElement).getByRole('link', { name: 'Коллекция' })).toHaveStyle({ pointerEvents: 'auto' });
});
