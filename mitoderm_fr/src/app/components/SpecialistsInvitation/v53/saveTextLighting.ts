import identity from "../identity.json";
import versionInfo from "./version.json";
import { editorFetch } from "@app/auth/api";
import type { TextLightSettings } from "./textLightSettings";
export async function saveTextLighting(settings: Required<TextLightSettings>, expected: Required<TextLightSettings>, signal: AbortSignal) {
  const response = await editorFetch("/ui-builder/components/text-lighting", {
    method: "PATCH", signal, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ componentId: identity.id, version: versionInfo.version, settings, expected }),
  });
  if (!response.ok) throw new Error(response.status === 409 ? "conflict" : "error");
}
