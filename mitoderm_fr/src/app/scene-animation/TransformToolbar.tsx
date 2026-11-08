import type { GizmoMode } from './viewportGizmo';
export function TransformToolbar({ mode, onMode, compact, onCompact, camera }: { mode: GizmoMode; onMode(mode: GizmoMode): void; compact: boolean; onCompact(): void; camera?: boolean }) {
  return <div className="scene-editor__transform-tools">
    {!camera && <><button type="button" aria-pressed={mode === 'translate'} onClick={() => onMode('translate')}>↔ Перемещение</button><button type="button" aria-pressed={mode === 'rotate'} onClick={() => onMode('rotate')}>⟳ Вращение</button></>}
    <button type="button" onClick={onCompact}>{compact ? 'Вернуться к настройкам' : 'Править на холсте'}</button>
    {compact && <small>{camera ? 'Положение камеры и цель взгляда — во вкладке «Объект».' : 'Тяните стрелку или кольцо на холсте. X — красный, Y — зелёный, Z — синий.'}</small>}
  </div>;
}
