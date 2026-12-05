import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check, Link2, LoaderCircle, Pencil, Plus, Save, X } from 'lucide-react';
import { useEditorAuthenticated } from '@app/auth/useEditorAuthenticated';
import { useLang } from '@i18n/i18n';
import { L } from '@i18n/localized';
import { AnchorPicker } from '@app/scene-animation/anchors/AnchorPicker';
import { resolvePageTarget, type AnchorTarget } from '@app/scene-animation/anchors/targets';
import type { ComponentPlacement } from '../ComponentPlacement';
import { addItem, AssignmentError, saveAssignment, saveMenuSceneAssignment, saveName, saveSceneAssignment, type TrackingItem, type TrackingUpdate } from './api';
import { isSceneTarget, SceneSelectorFields, type SceneScope } from './SceneSelectorFields';
import './SceneNavTrackingEditor.css';

type EditorProps = { placement: ComponentPlacement; item: TrackingItem; menuSceneSelector?: string; onSaved(update: TrackingUpdate): void; onMenuSceneSelectorSaved(selector?: string): void };
type AddProps = { placement: ComponentPlacement; items: readonly TrackingItem[]; onSaved(update: TrackingUpdate): void };
type SelectorDraft = { selector: string; expectedSelector: string };
type NameDraft = { value: string; expectedName: string };
type ScenePicking = { scope: SceneScope; expected: string };

function useSave(onSaved: EditorProps['onSaved']) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const active = useRef(true);
  const pending = useRef(false);
  const request = useRef<AbortController | null>(null);
  const accept = useRef(onSaved);
  accept.current = onSaved;
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; pending.current = false; request.current?.abort(); };
  }, []);
  const commit = useCallback(async (
    operation: (signal: AbortSignal) => Promise<void>, update: TrackingUpdate, done: () => void,
  ) => {
    if (pending.current) return;
    pending.current = true;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true); setError('');
    try {
      await operation(controller.signal);
      if (!active.current || controller.signal.aborted) return;
      accept.current(update);
      done();
    } catch (cause) {
      if (active.current && !controller.signal.aborted) {
        setError(cause instanceof AssignmentError && cause.status === 409 ? 'conflict' : 'save');
      }
    } finally {
      if (request.current === controller) {
        pending.current = false;
        if (active.current) setBusy(false);
      }
    }
  }, []);
  return { busy, error, setError, commit };
}

function validName(value: string) {
  return Boolean(value) && [...value].length <= 180 && !/\p{Cc}/u.test(value);
}

function Message({ error, busy, onClose, onRetry }: { error: string; busy: boolean; onClose(): void; onRetry?(): void }) {
  const { tr, dir } = useLang();
  const text = error === 'conflict'
    ? tr(L('The menu changed in the page file. Your draft is kept. Refresh the page, then try again.', 'Меню изменилось в файле страницы. Черновик сохранён. Обновите страницу и повторите попытку.', 'התפריט השתנה בקובץ העמוד. הטיוטה נשמרה. רעננו את העמוד ונסו שוב.'))
    : error === 'target'
      ? tr(L('The selected block is missing or ambiguous. Choose it again.', 'Выбранный блок отсутствует или неоднозначен. Выберите его снова.', 'הבלוק שנבחר חסר או אינו ייחודי. בחרו בו שוב.'))
      : error === 'name'
        ? tr(L('Enter a name from 1 to 180 characters without control characters.', 'Введите название от 1 до 180 символов без управляющих символов.', 'הזינו שם של 1 עד 180 תווים ללא תווי בקרה.'))
        : tr(L('Could not save the change. Your draft is kept; try again.', 'Не удалось сохранить изменение. Черновик сохранён; повторите попытку.', 'לא ניתן לשמור את השינוי. הטיוטה נשמרה; נסו שוב.'));
  return createPortal(<div data-editor-tools className="scene-nav-editor-message" role="alert" dir={dir}>
    <span>{text}</span>
    {onRetry && <button type="button" disabled={busy} onClick={onRetry}>{tr(L('Retry', 'Повторить', 'נסו שוב'))}</button>}
    <button type="button" disabled={busy} aria-label={tr(L('Close message', 'Закрыть сообщение', 'סגירת ההודעה'))} onClick={onClose}><X size={16} aria-hidden="true" /></button>
  </div>, document.body);
}

export function SceneNavItemEditor(props: EditorProps) {
  return useEditorAuthenticated() ? <ItemEditor {...props} /> : null;
}

const OPEN_PANEL_EVENT = 'scene-nav-item-editor-open';
function ItemEditor({ placement, item, menuSceneSelector, onSaved, onMenuSceneSelectorSaved }: EditorProps) {
  const { tr, dir } = useLang();
  const { busy, error, setError, commit } = useSave(onSaved);
  const [panelOpen, setPanelOpen] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);
  const [selectorDraft, setSelectorDraft] = useState<SelectorDraft | null>(null);
  const [nameDraft, setNameDraft] = useState<NameDraft | null>(null);
  const [scenePicking, setScenePicking] = useState<ScenePicking | null>(null);
  const [sceneDraft, setSceneDraft] = useState<(ScenePicking & { selector: string }) | null>(null);
  const badge = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const settingsLabel = `${tr(L('Menu item settings', 'Настройки пункта меню', 'הגדרות פריט התפריט'))}: ${item.name || item.id}`;
  const chooseLabel = `${tr(L('Choose block', 'Выбрать блок', 'בחירת בלוק'))}: ${item.name || item.id}`;
  const finish = useCallback(() => {
    setPanelOpen(false); setNameDraft(null); setSelectorDraft(null); setScenePicking(null); setSceneDraft(null); setError('');
  }, [setError]);
  useEffect(() => {
    const closeOther = (event: Event) => {
      if ((event as CustomEvent<string>).detail === panelId) return;
      setPanelOpen(false); setPicking(null); setNameDraft(null); setSelectorDraft(null); setScenePicking(null); setSceneDraft(null); setError('');
    };
    window.addEventListener(OPEN_PANEL_EVENT, closeOther);
    return () => window.removeEventListener(OPEN_PANEL_EVENT, closeOther);
  }, [panelId, setError]);
  const closePanel = () => {
    if (busy) return;
    finish(); badge.current?.focus({ preventScroll: true });
  };
  const assign = useCallback((draft: SelectorDraft) => {
    try { resolvePageTarget(draft.selector); } catch { setError('target'); return; }
    void commit(
      signal => saveAssignment(placement, draft.expectedSelector, item.id, draft.selector, signal),
      items => items.map(current => current.id === item.id ? { ...current, selector: draft.selector } : current),
      finish,
    );
  }, [commit, finish, item.id, placement, setError]);
  const choose = useCallback((target: AnchorTarget) => {
    if (picking === null) return;
    const draft = { selector: target.selector, expectedSelector: picking };
    setPicking(null); setSelectorDraft(draft); assign(draft);
  }, [assign, picking]);
  const cancelPicking = useCallback(() => setPicking(null), []);
  const saveScene = useCallback((scope: SceneScope, expected: string, selector: string) => {
    setSceneDraft({ scope, expected, selector });
    void commit(
      signal => scope === 'item'
        ? saveSceneAssignment(placement, expected, item.id, selector, signal)
        : saveMenuSceneAssignment(placement, expected, selector, signal),
      items => {
        if (scope === 'menu') return [...items];
        return items.map(current => {
          if (current.id !== item.id) return current;
          const next = { ...current };
          if (selector) next.sceneSelector = selector; else delete next.sceneSelector;
          return next;
        });
      },
      () => { if (scope === 'menu') onMenuSceneSelectorSaved(selector || undefined); finish(); },
    );
  }, [commit, finish, item.id, onMenuSceneSelectorSaved, placement]);
  const chooseScene = useCallback((target: AnchorTarget) => {
    if (!scenePicking) return;
    const current = scenePicking; setScenePicking(null); saveScene(current.scope, current.expected, target.selector);
  }, [saveScene, scenePicking]);
  const cancelScenePicking = useCallback(() => setScenePicking(null), []);
  const rename = (event: FormEvent) => {
    event.preventDefault();
    if (!nameDraft || busy) return;
    const name = nameDraft.value.trim();
    if (!validName(name)) { setError('name'); return; }
    if (name === nameDraft.expectedName) { finish(); return; }
    void commit(
      signal => saveName(placement, nameDraft.expectedName, item.id, name, signal),
      items => items.map(current => current.id === item.id ? { ...current, name } : current),
      finish,
    );
  };
  const currentSceneAnchor = scenePicking?.scope === 'item' ? item.sceneSelector ?? menuSceneSelector ?? '' : menuSceneSelector ?? '';
  return <>
    <div data-editor-tools className="scene-nav-item-controls" aria-busy={busy} onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
      <button ref={badge} type="button" className="scene-nav-edit-badge" disabled={busy} aria-label={settingsLabel} aria-expanded={panelOpen} aria-controls={panelId} title={settingsLabel}
        onClick={() => {
          if (panelOpen) { closePanel(); return; }
          setError(''); setSelectorDraft(null); setNameDraft({ value: item.name, expectedName: item.name }); setPanelOpen(true);
          window.dispatchEvent(new CustomEvent(OPEN_PANEL_EVENT, { detail: panelId }));
        }}><Pencil size={12} aria-hidden="true" /></button>
    </div>
    {panelOpen && nameDraft && createPortal(<aside id={panelId} data-editor-tools className="scene-nav-item-editor-panel" role="dialog" aria-label={settingsLabel} dir={dir}
      style={{ visibility: picking !== null || scenePicking !== null ? 'hidden' : undefined }} onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}
      onKeyDown={event => { event.stopPropagation(); if (event.key === 'Escape' && !busy) { event.preventDefault(); closePanel(); } }}>
      <header><strong>{item.name || item.id}</strong><button type="button" disabled={busy} aria-label={tr(L('Close item settings', 'Закрыть настройки пункта', 'סגירת הגדרות הפריט'))} onClick={closePanel}><X size={15} aria-hidden="true" /></button></header>
      <form onSubmit={rename}>
        <label><span>{tr(L('Button text', 'Текст кнопки', 'טקסט הכפתור'))}</span><input autoFocus maxLength={180} disabled={busy} value={nameDraft.value} aria-label={tr(L('Menu item text', 'Текст пункта меню', 'טקסט פריט התפריט'))}
          onChange={event => { setNameDraft({ ...nameDraft, value: event.target.value }); setError(''); }} /></label>
        <button type="submit" disabled={busy || !validName(nameDraft.value.trim()) || nameDraft.value.trim() === nameDraft.expectedName} aria-label={tr(L('Save text', 'Сохранить текст', 'שמירת הטקסט'))}>
          {busy ? <LoaderCircle className="scene-nav-spin" size={15} aria-hidden="true" /> : <Save size={15} aria-hidden="true" />}{tr(L('Save text', 'Сохранить текст', 'שמירת הטקסט'))}</button>
      </form>
      <div className="scene-nav-item-editor-assignment">
        <span>{tr(L('Visible block', 'Отслеживаемый блок', 'הבלוק במעקב'))}</span>
        <code>{item.selector || tr(L('Not assigned', 'Не назначен', 'לא משויך'))}</code>
        <button type="button" disabled={busy} aria-label={chooseLabel} onClick={() => { setError(''); setSelectorDraft(null); setPicking(item.selector); }}>
          <Link2 size={15} aria-hidden="true" />{tr(L('Choose / reassign block', 'Выбрать / переназначить блок', 'בחירה או שינוי בלוק'))}</button>
      </div>
      <SceneSelectorFields item={item} menuSceneSelector={menuSceneSelector} busy={busy}
        onChoose={scope => { setError(''); setScenePicking({ scope, expected: scope === 'item' ? item.sceneSelector ?? '' : menuSceneSelector ?? '' }); }}
        onClear={scope => saveScene(scope, scope === 'item' ? item.sceneSelector ?? '' : menuSceneSelector ?? '', '')} />
    </aside>, document.body)}
    {picking !== null && <AnchorPicker onChoose={choose} onCancel={cancelPicking} anchors={[item]} />}
    {scenePicking && <AnchorPicker initialMode="component" targetFilter={isSceneTarget}
      targetError={tr(L('Choose a component that publishes scene readiness metadata.', 'Выберите компонент, который публикует метаданные готовности сцены.', 'בחרו רכיב שמפרסם מטא־נתונים של מוכנות הסצנה.'))}
      onChoose={chooseScene} onCancel={cancelScenePicking} anchors={currentSceneAnchor ? [{ name: item.name || item.id, selector: currentSceneAnchor }] : []} />}
    {error && <Message error={error} busy={busy} onClose={() => { setError(''); setSelectorDraft(null); setSceneDraft(null); }}
      onRetry={selectorDraft ? () => assign(selectorDraft) : sceneDraft ? () => saveScene(sceneDraft.scope, sceneDraft.expected, sceneDraft.selector) : undefined} />}
  </>;
}

export function SceneNavAddItem(props: AddProps) {
  return useEditorAuthenticated() ? <AddItem {...props} /> : null;
}

function newItemId(items: readonly TrackingItem[]) {
  let id = '';
  do {
    const value = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    id = `item-${value}`;
  } while (items.some(item => item.id === id));
  return id;
}

function AddItem({ placement, items, onSaved }: AddProps) {
  const { tr } = useLang();
  const { busy, error, setError, commit } = useSave(onSaved);
  const [draft, setDraft] = useState<{ id: string; name: string } | null>(null);
  const create = (event: FormEvent) => {
    event.preventDefault();
    if (!draft || busy) return;
    const name = draft.name.trim();
    if (!validName(name)) { setError('name'); return; }
    void commit(
      signal => addItem(placement, draft.id, name, signal),
      current => [...current, { id: draft.id, name, selector: '' }],
      () => setDraft(null),
    );
  };
  return <>
    <div data-editor-tools className="scene-nav-add-control" aria-busy={busy} onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
      {draft ? <form className="scene-nav-name-form" onSubmit={create}>
        <input autoFocus maxLength={180} disabled={busy} value={draft.name} placeholder={tr(L('Item name', 'Название пункта', 'שם הפריט'))}
          aria-label={tr(L('New item name', 'Название нового пункта', 'שם הפריט החדש'))}
          onChange={event => { setDraft({ ...draft, name: event.target.value }); setError(''); }}
          onKeyDown={event => { if (event.key === 'Escape' && !busy) { event.preventDefault(); setDraft(null); setError(''); } }} />
        <button type="submit" disabled={busy || !validName(draft.name.trim())} aria-label={tr(L('Create item', 'Создать пункт', 'יצירת הפריט'))}>
          {busy ? <LoaderCircle className="scene-nav-spin" size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}</button>
        <button type="button" disabled={busy} aria-label={tr(L('Cancel adding', 'Отменить добавление', 'ביטול ההוספה'))} onClick={() => { setDraft(null); setError(''); }}><X size={15} aria-hidden="true" /></button>
      </form> : <button type="button" className="scene-nav-add-button" disabled={busy} aria-label={tr(L('Add menu item', 'Добавить пункт меню', 'הוספת פריט לתפריט'))}
        onClick={() => { setError(''); setDraft({ id: newItemId(items), name: '' }); }}><Plus size={18} aria-hidden="true" /></button>}
    </div>
    {error && <Message error={error} busy={busy} onClose={() => setError('')} onRetry={error === 'save' && draft ? () => {
      const name = draft.name.trim();
      void commit(signal => addItem(placement, draft.id, name, signal), current => [...current, { id: draft.id, name, selector: '' }], () => setDraft(null));
    } : undefined} />}
  </>;
}
