import { useEffect, useRef, useState } from 'react';
import type { SceneEditorAPI } from '../sceneBridge';
import type { SceneSource } from '../objectSchema';
import { parseVideo, type SceneVideo } from './model';
import { uploadVideo, videoMetadata } from './media';

export function ReverseVideoControl({ api, source, video, change }: { api: SceneEditorAPI; source?: SceneSource; video: SceneVideo; change(patch: Partial<SceneVideo>): void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const controller = useRef<AbortController>();
  useEffect(() => { setBusy(false); return () => controller.current?.abort(); }, [api, source?.componentId, source?.version, video.src]);
  async function upload(file: File) {
    if (!source || busy) return;
    controller.current?.abort(); const abort = new AbortController(); controller.current = abort;
    setBusy(true); setError(''); let temporary = '';
    const original = api.video?.();
    const relevant = () => !abort.signal.aborted && controller.current === abort && api.video?.()?.src === original?.src && api.video?.()?.duration === original?.duration;
    try {
      if (!/\.(mp4|webm)$/i.test(file.name) || !file.size || file.size > 200 * 1024 * 1024) throw new Error('Выберите MP4 или WebM до 200 МБ.');
      temporary = URL.createObjectURL(file);
      const metadata = await videoMetadata(temporary, abort.signal, file);
      if (!relevant() || !original) return;
      parseVideo({ ...original, reverseVideo: { enabled: true, src: '/reverse.mp4', duration: metadata.duration } });
      const src = await uploadVideo(file, source, abort.signal);
      if (!relevant()) return;
      const current = api.video?.(); if (!current) return;
      api.setVideoSource?.(source);
      // Merge with current settings, including edits made while upload was pending.
      api.setVideo?.(parseVideo({ ...current, catchUp: true, reverseCatchUp: true, reverseVideo: { enabled: true, src, duration: metadata.duration } }));
    } catch (reason) { if (relevant()) setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { if (temporary) URL.revokeObjectURL(temporary); if (controller.current === abort) setBusy(false); }
  }
  return <details className="scene-video__reverse-control" open>
    <summary>Реверс-видео</summary>
    <div className="scene-video__reverse-settings">
      <p>Загрузите копию основного ролика с кадрами в обратном порядке, той же длительности. Якоря пока общие.</p>
      <label><input type="checkbox" checked={video.reverseVideo?.enabled ?? false} disabled={!video.reverseVideo || busy} onChange={e => {
        if (video.reverseVideo) change({ catchUp: true, reverseCatchUp: true, reverseVideo: { ...video.reverseVideo, enabled: e.target.checked } });
      }} /> Использовать реверс-видео</label>
      <label>Файл реверс-видео<input aria-label="Файл реверс-видео" type="file" accept="video/mp4,video/webm,.mp4,.webm" disabled={busy || !source} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void upload(file); }} /></label>
      {!source && <small>Сохраните сцену в компонент, чтобы загрузить файл.</small>}
      {video.reverseVideo && <><small>{video.reverseVideo.src}</small><button type="button" disabled={busy} onClick={() => change({ reverseVideo: undefined })}>Удалить реверс-дорожку</button></>}
      {busy && <p role="status">Загружаем реверс-видео…</p>}{error && <p role="alert">{error}</p>}
    </div>
  </details>;
}
