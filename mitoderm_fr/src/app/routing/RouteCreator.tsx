import { useId, useRef, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { editorFetch } from '@app/auth/api';
import { buildRouteTree, type RouteDefinition, type RouteTreeNode } from './model';

function find(nodes: RouteTreeNode[], id: string): RouteTreeNode | undefined {
  for (const node of nodes) { if (node.id === id) return node; const nested = find(node.children, id); if (nested) return nested; }
}
export function RouteCreator({ parent, onSaved }: { parent?: RouteTreeNode; onSaved(routes: RouteDefinition[]): void }) {
  const id = useId(), pending = useRef(false);
  const [path, setPath] = useState(''), [name, setName] = useState(''), [index, setIndex] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [status, setStatus] = useState('');
  const fullPath = `${(parent?.url ?? '').replace(/\/$/, '')}/${index ? '' : path.trim()}` || '/';
  async function create(event: FormEvent) {
    event.preventDefault(); if (pending.current) return;
    pending.current = true; setBusy(true); setError(''); setStatus('');
    try {
      const response = await editorFetch('/ui-builder/routes');
      if (!response.ok) throw new Error(await response.text());
      const snapshot = await response.json();
      if (parent) {
        const current = find(buildRouteTree(snapshot.routes), parent.id);
        if (!current || current.url !== parent.url) throw new Error('Родительский путь изменился. Откройте карту заново перед созданием.');
      }
      const saved = await editorFetch('/ui-builder/routes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        parentId: parent?.id ?? '', path: index ? '' : path.trim(), pageName: name.trim(), preset: 'page', expectedRevision: snapshot.revision,
      }) });
      if (!saved.ok) throw new Error(await saved.text());
      const result = await saved.json();
      if (!Array.isArray(result.routes)) throw new Error('Сервис не вернул сохранённое дерево маршрутов.');
      onSaved(result.routes); setPath(''); setName(''); setIndex(false); setStatus(`Создана страница ${result.pageId}: ${fullPath}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { pending.current = false; setBusy(false); }
  }
  return <form className="routing-map-create" data-route-create aria-label={`Создать маршрут: ${parent?.id ?? 'root'}`} onSubmit={create}>
    <div className="routing-map-create-title"><Plus size={16} /><strong>{parent ? `Новый маршрут в ${parent.url}` : 'Новый маршрут в корне'}</strong></div>
    <div className="routing-map-create-fields">
      <label htmlFor={`${id}-path`}>Новый путь<input id={`${id}-path`} value={path} onChange={e => setPath(e.target.value)} required={!index} disabled={busy || index} placeholder="test-product" pattern="([A-Za-z0-9_\x2d]+|:[A-Za-z_][A-Za-z0-9_]*)(/([A-Za-z0-9_\x2d]+|:[A-Za-z_][A-Za-z0-9_]*))*|\*" maxLength={300} spellCheck={false} dir="ltr" /></label>
      <label htmlFor={`${id}-name`}>Имя новой страницы<input id={`${id}-name`} value={name} onChange={e => setName(e.target.value)} required disabled={busy} placeholder="ProductTest" pattern="[A-Za-z_][A-Za-z0-9_\x2d]{0,127}" maxLength={128} spellCheck={false} dir="ltr" /></label>
      <label htmlFor={`${id}-preset`}>Пресет<select id={`${id}-preset`} value="page" disabled={busy} onChange={() => {}}><option value="page">Пустая страница</option></select></label>
    </div>
    <div className="routing-map-create-bottom"><label><input type="checkbox" checked={index} disabled={busy} onChange={e => setIndex(e.target.checked)} /> Index — страница по адресу родителя</label><code dir="ltr">{fullPath}</code>
      <button type="submit" className="focus-ring" disabled={busy || !name.trim() || (!index && !path.trim())}><Plus size={16} />{busy ? 'Создание…' : 'Создать маршрут и страницу'}</button>
    </div>
    <small>Путь задаётся относительно этой ветки. Имя страницы — латиница, цифры, дефис или подчёркивание. Новая страница начнётся с пустого списка секций.</small>
    {error && <p role="alert">{error}</p>}{status && <p role="status">{status}</p>}
  </form>;
}
