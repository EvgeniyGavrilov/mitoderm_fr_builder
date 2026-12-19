import { act, cleanup, screen, fireEvent, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { Component } from './Component';
import { Component as PublicComponent } from '../index';
import { checkEditPermission, clearToken, TOKEN_KEY } from '@app/auth/api';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it.each([['direct', Component], ['public facade', PublicComponent]] as const)('opens both footer translations through the %s implementation', async (_name, Card) => {
  vi.stubEnv('MODE', 'versions');
  vi.stubEnv('DEV', true);
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ canEdit: true })));
  localStorage.setItem(TOKEN_KEY, 'test-editor-token');
  await act(async () => { await checkEditPermission(); });
  try {
    const view = renderWithLanguage(<Card />, { lang: 'ru' });
    for (const label of ['Условия клуба', 'Проверить статус карты']) {
      const button = within(view.target).getByRole('button', { name: label });
      expect(button).toHaveAttribute('aria-disabled', 'true');
      await view.user.dblClick(button);
      expect(screen.getByRole('dialog', { name: 'Редактирование перевода' })).toBeInTheDocument();
      await view.user.keyboard('{Escape}');
    }
    expect(fetch).toHaveBeenCalledTimes(1);
  } finally { act(() => clearToken()); }
});

async function completeForm(view: ReturnType<typeof renderWithLanguage>) {
  await view.user.type(screen.getByLabelText(/^Имя/), 'Анна');
  await view.user.type(screen.getByLabelText(/^Фамилия/), 'Коэн');
  await view.user.type(screen.getByLabelText(/^Телефон/), '+972501234567');
  await view.user.type(screen.getByLabelText(/^Электронная почта/), 'anna@example.com');
  await view.user.type(screen.getByLabelText(/^Дата рождения/), '1990-01-02');
  await view.user.type(screen.getByLabelText(/^Название клиники/), 'Clinic');
  await view.user.type(screen.getByLabelText(/Instagram/), 'https://example.com/clinic');
  await view.user.type(screen.getByLabelText(/^Адрес доставки/), 'Tel Aviv, Dizengoff 1');
  await view.user.click(screen.getByLabelText(/условиями клуба/));
}

it('calculates points and switches the mobile menu', async () => {
  const view = renderWithLanguage(<Component id="club" />, { lang: 'ru' });
  expect(view.container.querySelector('#club')).toBeInTheDocument();
  expect(view.container.querySelector('.mitocard__header nav')).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('slider'), { target: { value: '5000' } });
  expect(screen.getByText('50')).toBeInTheDocument();
  await view.user.click(screen.getByRole('button', { name: /10.000 ₪/ }));
  expect(screen.getByRole('slider')).toHaveValue('10000');
  expect(screen.getByText('100')).toBeInTheDocument();
  await view.user.click(screen.getByRole('button', { name: 'Открыть меню' }));
  expect(screen.getByRole('button', { name: 'Закрыть меню' })).toHaveAttribute('aria-expanded', 'true');
  expect(view.container.querySelector('.mitocard__mobile-nav')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Вступить в клуб' })).toBeEnabled();
  const zone = view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!;
  expect(zone.style.display).toBe('contents');
  expect(zone.style.height).toBe('');
});

it('keeps form fields usable and translates their placeholders', async () => {
  const view = renderWithLanguage(<Component />, { lang: 'ru' });
  const firstName = screen.getByLabelText(/^Имя/);
  await view.user.type(firstName, 'Анна');
  expect(firstName).toHaveValue('Анна');
  expect(screen.getByPlaceholderText('Название вашей клиники или кабинета')).toBeRequired();
  expect(screen.getByLabelText(/Instagram/)).not.toBeRequired();
  await view.switchLanguage('en');
  expect(screen.getByLabelText(/^First name/)).toHaveValue('Анна');
  expect(screen.getByPlaceholderText('Your clinic or practice name')).toBeInTheDocument();
});

it('submits all application fields, resets the form and confirms delivery', async () => {
  const request = vi.fn().mockResolvedValue(new Response('{"ok":true}', { status: 200 }));
  vi.stubGlobal('fetch', request);
  const view = renderWithLanguage(<Component />, { lang: 'ru' });
  await completeForm(view);
  await view.user.click(screen.getByRole('button', { name: 'Вступить в клуб' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Спасибо! Ваша заявка отправлена.');
  expect(request).toHaveBeenCalledWith('/ui-builder/mitocard/application', expect.objectContaining({ method: 'POST' }));
  const options = request.mock.calls[0][1];
  expect(JSON.parse(options.body)).toMatchObject({
    firstName: 'Анна', lastName: 'Коэн', phone: '+972501234567', email: 'anna@example.com',
    birth: '1990-01-02', clinic: 'Clinic', social: 'https://example.com/clinic',
    address: 'Tel Aviv, Dizengoff 1', consent: true, marketing: false,
  });
  expect(screen.getByLabelText(/^Имя/)).toHaveValue('');
});

it('keeps entered data and allows retry after a delivery error', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 503 })));
  const view = renderWithLanguage(<Component />, { lang: 'ru' });
  await completeForm(view);
  await view.user.click(screen.getByRole('button', { name: 'Вступить в клуб' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Не удалось отправить заявку. Попробуйте ещё раз позже.');
  expect(screen.getByLabelText(/^Имя/)).toHaveValue('Анна');
  expect(screen.getByRole('button', { name: 'Вступить в клуб' })).toBeEnabled();
});

it.each(['<!doctype html><html>SPA fallback</html>', '{"ok":false}', '{}', 'null'])('does not confirm delivery for an unexpected successful HTTP response: %s', async body => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status: 200 })));
  const view = renderWithLanguage(<Component />, { lang: 'ru' });
  await completeForm(view);
  await view.user.click(screen.getByRole('button', { name: 'Вступить в клуб' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Не удалось отправить заявку. Попробуйте ещё раз позже.');
  expect(screen.getByLabelText(/^Имя/)).toHaveValue('Анна');
  expect(screen.getByRole('button', { name: 'Вступить в клуб' })).toBeEnabled();
});
