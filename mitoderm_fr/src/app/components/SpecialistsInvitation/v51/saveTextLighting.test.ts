import identity from "../identity.json";
import versionInfo from "./version.json";
import { afterEach, expect, it, vi } from "vitest";
import { editorFetch } from "@app/auth/api";
import { saveTextLighting } from "./saveTextLighting";
import { DEFAULT_TEXT_LIGHT } from "./textLightSettings";
vi.mock("@app/auth/api", () => ({ editorFetch: vi.fn() }));
afterEach(() => vi.resetAllMocks());
it("saves every welcome setting independently of the scene light", async () => {
  vi.mocked(editorFetch).mockResolvedValue(new Response("{}", { status: 200 }));
  const expected = { ...DEFAULT_TEXT_LIGHT }, settings = { ...expected, positionX: 2, fontSize: 75, color: "#123456" };
  const controller = new AbortController();
  await saveTextLighting(settings, expected, controller.signal);
  const [url, options] = vi.mocked(editorFetch).mock.calls[0];
  expect(url).toBe("/ui-builder/components/text-lighting");
  expect(options?.signal).toBe(controller.signal);
  expect(JSON.parse(options?.body as string)).toEqual({ componentId: identity.id, version: versionInfo.version, settings, expected });
});
it.each([[409,"conflict"],[500,"error"],[403,"error"]])("reports a %s without claiming a save", async (status,message) => {
  vi.mocked(editorFetch).mockResolvedValue(new Response("failed", { status: Number(status) }));
  await expect(saveTextLighting(DEFAULT_TEXT_LIGHT, DEFAULT_TEXT_LIGHT, new AbortController().signal)).rejects.toThrow(String(message));
});
