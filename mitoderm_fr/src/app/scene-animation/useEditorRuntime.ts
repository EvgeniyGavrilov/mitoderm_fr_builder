import { useEffect } from 'react';
import type { SceneEditorAPI } from './sceneBridge';

/** Opening the panel owns an editing session, never the page's animation engine. */
export function useEditorRuntime(api: SceneEditorAPI | undefined, active: boolean) {
  useEffect(() => {
    if (!active || !api) return;
    if (api.editSession) { api.editSession(true); return () => api.editSession?.(false); }
    // Compatibility for external adapters: enable previews without disabling playback on exit.
    api.setEnabled(true);
    return () => { api.clearPreview(); api.highlight(null); };
  }, [api, active]);
}
