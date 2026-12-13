import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AccountControls } from "./AccountControls";

const login = {loginId:"one", authUrl:"https://auth.openai.com/test"};

it('shows the one-time code for a remote Codex login', () => {
  render(<AccountControls disabled={false} run={async () => true} login={{...login,userCode:'ABCD-EFGH'}} />);
  expect(screen.getByText('ABCD-EFGH')).toBeInTheDocument();
  expect(screen.getByRole('link', {name:'Открыть вход в OpenAI'})).toHaveAttribute('href', login.authUrl);
});
afterEach(() => vi.useRealTimers());

it("opens immediately, navigates after the response and reveals fallback after five seconds", async () => {
  vi.useFakeTimers();
  const popup = {closed:false, opener:{}, document:{title:"",body:{textContent:""}}, location:{replace:vi.fn()}, close:vi.fn()};
  const open = vi.spyOn(window,"open").mockReturnValue(popup as unknown as Window);
  const run = vi.fn(async () => { expect(open).toHaveBeenCalledOnce(); return true; });
  const view = render(<AccountControls disabled={false} run={run} />);
  await act(async () => fireEvent.click(screen.getByText("Войти в OpenAI")));
  expect(popup.opener).toBeNull();
  view.rerender(<AccountControls disabled={false} run={run} login={login} />);
  expect(popup.location.replace).toHaveBeenCalledWith(login.authUrl);
  expect(screen.queryByRole("link")).toBeNull();
  act(() => vi.advanceTimersByTime(4999));
  expect(screen.queryByRole("link")).toBeNull();
  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByRole("link")).toHaveAttribute("rel","noopener noreferrer");
  view.rerender(<AccountControls disabled={false} run={run} account={{type:"chatgpt",email:"a@example.com"}} />);
  expect(popup.close).toHaveBeenCalledOnce();
  expect(screen.queryByRole("link")).toBeNull();
});

it("shows fallback immediately when the popup is blocked", async () => {
  vi.spyOn(window,"open").mockReturnValue(null);
  const run = vi.fn(async () => true);
  const view = render(<AccountControls disabled={false} run={run} />);
  await act(async () => fireEvent.click(screen.getByText("Войти в OpenAI")));
  view.rerender(<AccountControls disabled={false} run={run} login={login} />);
  expect(screen.getByRole("link",{name:"Открыть вход в OpenAI"})).toHaveAttribute("href",login.authUrl);
});

it("closes a blank popup if the request fails", async () => {
  const popup = {opener:null,document:{title:"",body:{textContent:""}},close:vi.fn()};
  vi.spyOn(window,"open").mockReturnValue(popup as unknown as Window);
  render(<AccountControls disabled={false} run={async () => false} />);
  await act(async () => fireEvent.click(screen.getByText("Войти в OpenAI")));
  expect(popup.close).toHaveBeenCalledOnce();
});

it("does not render an unsafe login URL", () => {
  render(<AccountControls disabled={false} run={async () => true} login={{...login,authUrl:"javascript:alert(1)"}} />);
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByRole("alert")).toHaveTextContent("Некорректный адрес");
});
