import { useState, type ComponentProps } from 'react';
import { createPortal } from 'react-dom';
import { useTextEditingEnabled } from '@app/versioning/EditingContext';
import { useEditorAuthenticated } from '@app/auth/useEditorAuthenticated';
import { SceneEditor as SceneEditorV1 } from './v1/SceneEditor';
import { SceneEditorV2 } from './v2/SceneEditor';

export function SceneEditor(props: ComponentProps<typeof SceneEditorV1>) {
  const editing = useTextEditingEnabled(), authenticated = useEditorAuthenticated();
  if (!editing || !authenticated) return null;
  return <Versions {...props} />;
}
function Versions(props: ComponentProps<typeof SceneEditorV1>) {
  const key = `${props.storageKey ?? 'mitoderm:scene:v53'}:editor-version`;
  const [version, setVersion] = useState<'1' | '2'>(() => {
    try { return localStorage.getItem(key) === '1' ? '1' : '2'; } catch { return '2'; }
  });
  return <>
    {createPortal(<div className="scene-editor scene-editor__version-switch" data-editor-tools dir="ltr"><label>Редактор сцены<select aria-label="Версия редактора сцены" value={version} onChange={event => {
      const next = event.target.value as '1' | '2'; setVersion(next);
      try { localStorage.setItem(key, next); } catch { /* Keep switching available without storage. */ }
    }}><option value="1">v1 · клипы и привязки</option><option value="2">v2 · путь по якорям</option></select></label></div>, document.body)}
    {version === '1' ? <SceneEditorV1 {...props} /> : <SceneEditorV2 {...props} />}
  </>;
}
