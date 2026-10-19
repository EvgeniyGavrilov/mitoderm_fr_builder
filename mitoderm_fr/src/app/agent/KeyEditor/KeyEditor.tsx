import { forwardRef, useId, useImperativeHandle, useMemo } from 'react';
import { suggestionMap, type Suggestion } from './model';
import { useKeyEditor } from './useKeyEditor';
import './KeyEditor.css';

export type { Suggestion } from './model';
export interface KeyEditorHandle {
  focus: () => void;
  insertKey: (id: string) => boolean;
  getValue: () => string;
}
export interface KeyEditorProps {
  onOpenKey?: (id: string) => boolean;
  invalidKeys?: ReadonlySet<string>;
  hiddenSuggestions?: ReadonlySet<string>;
  value: string;
  onChange: (value: string) => void;
  suggestions: readonly Suggestion[];
  onBlur?: () => void;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
  className?: string;
  id?: string;
  maxLength?: number;
}

export const KeyEditor = forwardRef<KeyEditorHandle, KeyEditorProps>(function KeyEditor({
  value, onChange, suggestions, onBlur, disabled = false, label = 'Opening Sentence',
  placeholder = 'Type text or insert a key...', className = '', id, maxLength, invalidKeys, hiddenSuggestions, onOpenKey,
}, ref) {
  const generatedId = useId();
  const editorId = id ?? generatedId;
  const map = useMemo(() => suggestionMap(suggestions), [suggestions]);
  const { rootRef, focus, getValue, insertKey, ...handlers } = useKeyEditor({ value, onChange, map, disabled, maxLength, invalidKeys });
  useImperativeHandle(ref, () => ({ focus, getValue, insertKey }));

  return <div className={`key-editor ${className}`} data-disabled={disabled || undefined}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) onBlur?.(); }}>
    <label id={`${editorId}-label`} className="key-editor__label" onClick={focus}>{label}</label>
    <div className="key-editor__surface" onContextMenu={event=>{
      const target=event.target instanceof Element ? event.target.closest<HTMLElement>('[data-template-key], [data-context-key]') : null;
      const key=target?.dataset.templateKey ?? target?.dataset.contextKey;
      if(key && onOpenKey?.(key)) event.preventDefault();
    }}>
      <div ref={rootRef} {...handlers} id={editorId} className="key-editor__input"
        role="textbox" aria-multiline="true" aria-labelledby={`${editorId}-label`}
        aria-disabled={disabled} contentEditable={!disabled} suppressContentEditableWarning
        data-placeholder={placeholder} tabIndex={disabled ? -1 : 0} spellCheck={false} />
      <div className="key-editor__suggestions" role="group" aria-label="Вставить chip контекста">
        {suggestions.filter(item=>!hiddenSuggestions?.has(item.id)).map(suggestion => <button type="button" key={suggestion.id} data-context-key={suggestion.id} disabled={disabled}
          onMouseDown={event => event.preventDefault()} onClick={() => insertKey(suggestion.id)}>
          {suggestion.label}
        </button>)}
      </div>
    </div>
  </div>;
});
