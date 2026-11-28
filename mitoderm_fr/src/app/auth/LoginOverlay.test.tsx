import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { LoginOverlay } from "./LoginOverlay";
import { VersionControlOverlay } from "../versioning/VersionControlOverlay";
import { editorFetch, TOKEN_KEY } from "./api";

// jsdom не реализует native dialog; браузерное управление фокусом здесь не имитируем.
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: function () { this.setAttribute("open", ""); } });
  // The selected toolbar is hidden for offscreen/zero-height roots; jsdom has no layout.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 100, bottom: 400, left: 0, right: 800, width: 800, height: 300 } as DOMRect);
});

function mount() {
  return render(<><LoginOverlay /><VersionControlOverlay control={<select aria-label="Version" />}>
    <section>Editable block</section>
  </VersionControlOverlay></>);
}
function edit() {
  fireEvent.pointerMove(screen.getByText("Editable block"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
}
function submit() {
  fireEvent.change(screen.getByLabelText("Логин"), { target: { value: "editor" } });
  fireEvent.change(screen.getByLabelText("Пароль"), { target: { value: "test-password-123" } });
  fireEvent.click(screen.getByRole("button", { name: "Войти" }));
}
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });

it("opens login without a token and selects the original block only after server permission", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const fetch = vi.fn().mockResolvedValueOnce(json({ token: "jwt" })).mockResolvedValueOnce(json({ canEdit: true }));
  vi.stubGlobal("fetch", fetch);
  mount();
  edit();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
  submit();
  expect(await screen.findByRole("combobox")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(localStorage.getItem(TOKEN_KEY)).toBe("jwt");
  expect(new Headers(fetch.mock.calls[1][1].headers).get("Authorization")).toBe("Bearer jwt");
  const received = log.mock.calls.find(([stage]) => String(stage).endsWith("received"));
  const prefix = String(received?.[0]).split("]")[0] + "]";
  expect(log).toHaveBeenCalledWith(`${prefix} login-requested`, expect.any(Object));
  expect(log).toHaveBeenCalledWith(`${prefix} access-finished`, expect.objectContaining({ allowed: true }));
  expect(log).toHaveBeenCalledWith(`${prefix} selected`, expect.any(Object));
  expect(log).toHaveBeenCalledWith(`${prefix} element-under-pointer`, screen.getByText("Editable block"));
  const metadataLogs = log.mock.calls.filter(([, details]) => !(details instanceof Node));
  expect(JSON.stringify(metadataLogs)).not.toMatch(/jwt|test-password-123/);
});

it("checks an existing token on every Ctrl+E", async () => {
  localStorage.setItem(TOKEN_KEY, "existing");
  const fetch = vi.fn().mockImplementation(async () => json({ canEdit: true }));
  vi.stubGlobal("fetch", fetch);
  mount();
  edit();
  await screen.findByRole("combobox");
  edit();
  await screen.findByRole("combobox");
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("replaces expired token with login and cancellation does not select anything", async () => {
  localStorage.setItem(TOKEN_KEY, "expired");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 401 })));
  mount();
  edit();
  await screen.findByRole("dialog");
  expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Отмена" }));
  await act(async () => {});
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("combobox")).toBeNull();
});

it("shows wrong password and never activates editing", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Неверный логин или пароль", { status: 401 })));
  mount();
  edit();
  submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("Неверный логин");
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
});

it.each([403, 500])("keeps editing closed when permission check returns %s", async (status) => {
  localStorage.setItem(TOKEN_KEY, "existing");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status })));
  mount();
  edit();
  await screen.findByRole("alert");
  expect(screen.queryByRole("combobox")).toBeNull();
});

it("ignores a successful login response after cancellation", async () => {
  let resolve!: (response: Response) => void;
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(finish => { resolve = finish; })));
  mount();
  edit();
  submit();
  fireEvent.click(screen.getByRole("button", { name: "Отмена" }));
  await act(async () => { resolve(json({ token: "late" })); });
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
});

it("attaches JWT to mutations and clears selection when the server rejects it", async () => {
  localStorage.setItem(TOKEN_KEY, "jwt");
  const fetch = vi.fn().mockResolvedValueOnce(json({ canEdit: true })).mockResolvedValueOnce(new Response("", { status: 401 }));
  vi.stubGlobal("fetch", fetch);
  mount();
  edit();
  await screen.findByRole("combobox");
  await act(async () => { await editorFetch("/ui-builder/component-version", { method: "PATCH" }); });
  expect(new Headers(fetch.mock.calls[1][1].headers).get("Authorization")).toBe("Bearer jwt");
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
});

it("does not select a component removed while checking permissions", async () => {
  localStorage.setItem(TOKEN_KEY, "jwt");
  let resolve!: (response: Response) => void;
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(finish => { resolve = finish; })));
  const view = mount();
  edit();
  view.unmount();
  await act(async () => { resolve(json({ canEdit: true })); });
  await waitFor(() => expect(screen.queryByRole("combobox")).toBeNull());
});

it('selects the latest Ctrl+E target if the pointer changes while permission is pending', async () => {
  localStorage.setItem(TOKEN_KEY, 'jwt');
  let finish!: (response: Response) => void;
  const fetch = vi.fn(() => new Promise<Response>(resolve => { finish = resolve; })); vi.stubGlobal('fetch', fetch);
  render(<><LoginOverlay />
    <VersionControlOverlay control={<select aria-label="First version" />}><section>First target</section></VersionControlOverlay>
    <VersionControlOverlay control={<select aria-label="Second version" />}><section>Second target</section></VersionControlOverlay>
  </>);
  for (const title of ['First target', 'Second target']) {
    fireEvent.pointerMove(screen.getByText(title), { ctrlKey: true });
    fireEvent.keyDown(window, { key: 'e', code: 'KeyE', ctrlKey: true });
  }
  await act(async () => { finish(json({ canEdit: true })); });
  expect(screen.getByRole('combobox', { name: 'Second version' })).toBeInTheDocument();
  expect(screen.queryByRole('combobox', { name: 'First version' })).toBeNull();
  expect(fetch).toHaveBeenCalledOnce();
});
