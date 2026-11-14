import { afterEach, beforeEach, expect, it, vi } from 'vitest';

beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const response = () => new Response(JSON.stringify({ canEdit: true }));

it('opens the most recently requested component when a shared permission check finishes', async () => {
  const { TOKEN_KEY } = await import('./api');
  const { requestEditAccess } = await import('./access');
  localStorage.setItem(TOKEN_KEY, 'test-token');
  let finish!: (response: Response) => void;
  const fetch = vi.fn(() => new Promise<Response>(resolve => { finish = resolve; })); vi.stubGlobal('fetch', fetch);
  const oldTarget = vi.fn(), currentTarget = vi.fn();
  requestEditAccess(oldTarget); requestEditAccess(currentTarget);
  finish(response()); await vi.advanceTimersByTimeAsync(0);
  expect(fetch).toHaveBeenCalledOnce(); expect(oldTarget).not.toHaveBeenCalled(); expect(currentTarget).toHaveBeenCalledOnce();
});

it('recovers after a hanging permission request without a page reload and ignores its late response', async () => {
  const { TOKEN_KEY, isEditorAuthenticated } = await import('./api');
  const { requestEditAccess, LOGIN_EVENT } = await import('./access');
  localStorage.setItem(TOKEN_KEY, 'test-token');
  let finish!: (response: Response) => void;
  const fetch = vi.fn().mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; })).mockImplementation(() => Promise.resolve(response()));
  vi.stubGlobal('fetch', fetch);
  const messages: string[] = [];
  const login = (event: Event) => {
    event.preventDefault(); const request = (event as CustomEvent).detail;
    messages.push(request.message); request.finish(false);
  };
  window.addEventListener(LOGIN_EVENT, login);
  try {
    const abandoned = vi.fn(), retry = vi.fn(); requestEditAccess(abandoned);
    await vi.advanceTimersByTimeAsync(10001);
    expect(messages).toHaveLength(1); expect(messages[0]).toContain('время');
    expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
    finish(response()); await vi.advanceTimersByTimeAsync(0);
    expect(abandoned).not.toHaveBeenCalled(); expect(isEditorAuthenticated()).toBe(false);
    requestEditAccess(retry); await vi.advanceTimersByTimeAsync(0);
    expect(retry).toHaveBeenCalledOnce(); expect(isEditorAuthenticated()).toBe(true);
  } finally { window.removeEventListener(LOGIN_EVENT, login); }
});

it('does not leave access permanently pending when the login overlay is temporarily unmounted', async () => {
  const { TOKEN_KEY } = await import('./api');
  const { requestEditAccess } = await import('./access');
  const abandoned = vi.fn(), retry = vi.fn();
  requestEditAccess(abandoned); await vi.advanceTimersByTimeAsync(0);
  localStorage.setItem(TOKEN_KEY, 'test-token'); vi.stubGlobal('fetch', vi.fn(async () => response()));
  requestEditAccess(retry); await vi.advanceTimersByTimeAsync(0);
  expect(abandoned).not.toHaveBeenCalled(); expect(retry).toHaveBeenCalledOnce();
});

it('also bounds a stalled response body and does not authenticate after timeout', async () => {
  const { checkEditPermission, TOKEN_KEY, isEditorAuthenticated } = await import('./api');
  localStorage.setItem(TOKEN_KEY, 'test-token');
  let finish!: (value: unknown) => void;
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: () => new Promise(resolve => { finish = resolve; }) })));
  const result = checkEditPermission(); const failure = expect(result).rejects.toThrow('время');
  await vi.advanceTimersByTimeAsync(10001); await failure;
  finish({ canEdit: true }); await vi.advanceTimersByTimeAsync(0);
  expect(isEditorAuthenticated()).toBe(false);
});
