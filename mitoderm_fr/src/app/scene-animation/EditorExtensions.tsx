import { createContext, useContext, type ReactNode } from 'react';
import { SceneLauncher } from './SceneLauncher';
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
  const { launcherHost, sceneId } = useEditorExtensions();
  return launcherHost ? <SceneLauncher host={launcherHost} sceneId={sceneId}>{children}</SceneLauncher> : <>{children}</>;
}
