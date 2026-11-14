import { SceneFileProvider, useSceneFile } from './SceneFileContext';
import { useState, type ComponentProps } from 'react';
import { useTextEditingEnabled } from '@app/versioning/EditingContext';
import { useEditorAuthenticated } from '@app/auth/useEditorAuthenticated';
import { SceneEditor as SceneEditorV1 } from './v1/SceneEditor';
import { SceneEditorV2 } from './v2/SceneEditor';
import { EditorExtensionsContext, type EditorExtensions } from './EditorExtensions';
import { useSceneAssets } from './SceneObjectTools';

type Props = { document?: unknown } & ComponentProps<typeof SceneEditorV1> & Omit<EditorExtensions, 'versionControl'>;
export function SceneEditor(props: Props) {
  const editing = useTextEditingEnabled(), authenticated = useEditorAuthenticated();
  if (!editing || !authenticated) return null;
  return props.document !== undefined && props.source ? <SceneFileProvider storageKey={props.storageKey} document={props.document} source={props.source} api={props.api}><Versions {...props} /></SceneFileProvider> : <Versions {...props} />;
}
function Versions(props: Props) {
  const file = useSceneFile();
  useSceneAssets(file ? undefined : props.api, props.storageKey ?? 'mitoderm:scene:v53');
  const key = `${props.storageKey ?? 'mitoderm:scene:v53'}:editor-version`;
  const [legacyVersion, setLegacyVersion] = useState<'1' | '2'>(() => {
    try { return localStorage.getItem(key) === '1' ? '1' : '2'; } catch { return '2'; }
  });
  const version = file?.version ?? legacyVersion;
  const setVersion = (next: '1' | '2') => file ? file.setVersion(next) : setLegacyVersion(next);
  const versionControl = <label>Редактор сцены<select aria-label="Версия редактора сцены" value={version} onChange={event => {
      const next = event.target.value as '1' | '2'; setVersion(next);
      try { if (!file) localStorage.setItem(key, next); } catch { /* Keep switching available without storage. */ }
    }}><option value="1">v1 · клипы и привязки</option><option value="2">v2 · путь по якорям</option></select></label>;
  return <EditorExtensionsContext.Provider value={{ source: props.source, launcherHost: props.launcherHost, sceneId: props.sceneId ?? props.storageKey, renderObjectSettings: props.renderObjectSettings, versionControl,
    objectContext: id => ({ ...(id === 'scene-video' ? { video: props.api?.video?.() } : {}), settings: props.api?.readSettings?.(id), definition: props.api?.addedObjects?.().find(item => item.id === id) }),
  }}>
    {version === '1' ? <SceneEditorV1 {...props} /> : <SceneEditorV2 {...props} />}
  </EditorExtensionsContext.Provider>;
}
