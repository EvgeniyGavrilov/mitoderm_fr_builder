import identity from "../identity.json";
import versionInfo from "./version.json";
import { afterEach, expect, it, vi } from "vitest";
import { editorFetch } from "@app/auth/api";
import { saveLighting } from "./saveLighting";
import { DEFAULT_LIGHT_SETTINGS } from "./lightSettings";
vi.mock("@app/auth/api", () => ({ editorFetch: vi.fn() }));
afterEach(() => vi.resetAllMocks());
it("saves to the current component version with its previous settings for conflict detection", async () => {
  vi.mocked(editorFetch).mockResolvedValue(new Response("{}", { status: 200 }));
  const expected = { ...DEFAULT_LIGHT_SETTINGS }, changed = { ...expected, intensity: 350, color: "#123456" }, controller = new AbortController();
  await saveLighting(changed, expected, controller.signal);
  const [url, options] = vi.mocked(editorFetch).mock.calls[0];
  expect(url).toBe("/ui-builder/components/lighting"); expect(options?.signal).toBe(controller.signal);
  expect(JSON.parse(options?.body as string)).toEqual({ componentId: identity.id, version: versionInfo.version, settings: changed, expected });
});
it.each([[409,"conflict"],[500,"error"],[403,"error"]])("reports a %s response without claiming persistence", async (status, message) => {
  vi.mocked(editorFetch).mockResolvedValue(new Response("failed", { status: status as number }));
  await expect(saveLighting({ ...DEFAULT_LIGHT_SETTINGS }, { ...DEFAULT_LIGHT_SETTINGS }, new AbortController().signal)).rejects.toThrow(message as string);
});
