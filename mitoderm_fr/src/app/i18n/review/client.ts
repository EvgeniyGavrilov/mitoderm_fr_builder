export class ReviewRequestError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export async function requestReview(base: string, token: string, method = 'GET', body?: unknown, signal?: AbortSignal) {
  const response = await fetch(`${base.replace(/\/$/, '')}/translations`, {
    method, cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-Review-Token': token },
    signal: signal ?? AbortSignal.timeout(10000),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (response.status === 409) throw new ReviewRequestError(409, 'Другой редактор уже сохранил изменения. Обновите страницу перед повторным сохранением.');
  if (response.status === 401 || response.status === 403) throw new ReviewRequestError(response.status, 'Нет доступа. Откройте полную ссылку редактора.');
  if (!response.ok) throw new ReviewRequestError(response.status, `AWS: ошибка ${response.status}. Изменения не сохранены.`);
  return response.json();
}
