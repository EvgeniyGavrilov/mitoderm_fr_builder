import identity from "../identity.json";
import versionInfo from "./version.json";
import { editorFetch } from "@app/auth/api";
import type { LightSettings } from "./lightSettings";
export type SaveState = "idle" | "saving" | "saved" | "error" | "conflict";
export async function saveLighting(settings: LightSettings, expected: LightSettings, signal: AbortSignal) {
  const response = await editorFetch("/ui-builder/components/lighting", {
    method: "PATCH", signal, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ componentId: identity.id, version: versionInfo.version, settings, expected }),
  });
  if (!response.ok) throw new Error(response.status === 409 ? "conflict" : "error");
}
