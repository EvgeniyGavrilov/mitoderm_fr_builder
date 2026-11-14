import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { SceneSource, SceneObjectReference } from './objectSchema';

export interface EditorExtensions {
  source?: SceneSource;
  launcherHost?: HTMLElement | null;
  sceneId?: string;
  versionControl?: ReactNode;
  renderObjectSettings?: (id: string) => ReactNode;
  objectContext?: (id: string) => Pick<SceneObjectReference, 'settings' | 'definition' | 'video'>;
}
export const EditorExtensionsContext = createContext<EditorExtensions>({});
export const useEditorExtensions = () => useContext(EditorExtensionsContext);
export function EditorLauncher({ children }: { children: ReactNode }) {
  const { launcherHost } = useEditorExtensions();
  return launcherHost ? createPortal(<div className="scene-editor scene-editor__launcher-inline" data-editor-tools dir="ltr">{children}</div>, launcherHost) : <>{children}</>;
}
