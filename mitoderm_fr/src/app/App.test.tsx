import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App";
import { TOKEN_KEY } from "./auth/api";

vi.mock("@app/routes", () => ({ router: {} }));
vi.mock("react-router", () => ({ RouterProvider: () => <div>Site</div> }));

afterEach(() => vi.unstubAllEnvs());

it.each([
  [true, "development"],
  [false, "production"],
])("does not request the editor service with DEV=%s and MODE=%s", (dev, mode) => {
  vi.stubEnv("DEV", dev);
  vi.stubEnv("MODE", mode);
  localStorage.setItem(TOKEN_KEY, "saved-editor-token");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  render(<App />);
  window.dispatchEvent(new CustomEvent("mitoderm-agent-open"));
  expect(fetch).not.toHaveBeenCalled();
});
