import { editorFetch } from '../../auth/api';
import type { SceneSource } from '../objectSchema';
import { parseMp4FrameRate } from './frameRate';
import type { SourceFrameRateType, VideoFrameMetadata } from './model';

export function resolveVideoURL(src: string, source?: SceneSource) {
  if (!src.startsWith('./media/')) return src;
  if (!source) throw new Error('Для локального видео не указан компонент-владелец.');
  const path = `/src/app/components/${source.componentId}/${source.version}/${src.slice(2)}`;
  if (import.meta.env.DEV) return path;
  return `${import.meta.env.BASE_URL}scene-media/${source.componentId}/${source.version}/${src.slice(8)}`;
}
export async function uploadVideo(file: File, source: SceneSource, signal?: AbortSignal) {
  signal?.throwIfAborted();
  if (!/\.(mp4|webm)$/i.test(file.name) || file.size > 200 * 1024 * 1024 || file.size === 0) throw new Error('Выберите MP4 или WebM до 200 МБ.');
  const query = new URLSearchParams({ componentId: source.componentId, version: source.version });
  const response = await editorFetch(`/ui-builder/components/scene/video?${query}`, { method: 'POST', body: file, signal, headers: { 'Content-Type': 'application/octet-stream' } });
  signal?.throwIfAborted();
  if (!response.ok) throw new Error(`Не удалось сохранить видео в компонент (${response.status}).`);
  const result = await response.json();
  signal?.throwIfAborted();
  if (typeof result.src !== 'string' || !/^\.\/media\/[a-f0-9]+\.(mp4|webm)$/.test(result.src)) throw new Error('Некорректный ответ загрузки видео.');
  return result.src as string;
}
export interface VideoMetadata extends VideoFrameMetadata { duration: number }
export async function videoMetadata(src: string, signal?: AbortSignal, file?: File): Promise<VideoMetadata> {
  signal?.throwIfAborted();
  let measured: VideoFrameMetadata = {};
  if (file && /\.mp4$/i.test(file.name)) {
    const bytes = await file.arrayBuffer();
    signal?.throwIfAborted();
    const frameRate = parseMp4FrameRate(bytes);
    if (frameRate) measured = { sourceFps: frameRate.fps, sourceFrameRateType: frameRate.type };
  }
  const metadata = await readVideoMetadata(src, signal, measured.sourceFps === undefined);
  signal?.throwIfAborted();
  return { ...metadata, ...measured };
}
export async function measureVideoFrameRate(src: string, signal?: AbortSignal): Promise<VideoFrameMetadata> {
  signal?.throwIfAborted();
  if (/\.mp4(?:$|[?#])/i.test(src)) {
    try {
      const response = await fetch(src, { signal, credentials: 'same-origin', cache: 'force-cache' });
      signal?.throwIfAborted();
      if (response.ok) {
        const bytes = await response.arrayBuffer();
        signal?.throwIfAborted();
        const frameRate = parseMp4FrameRate(bytes);
        if (frameRate) return { sourceFps: frameRate.fps, sourceFrameRateType: frameRate.type };
      }
    } catch (error) { if (signal?.aborted) throw error; }
  }
  const { sourceFps, sourceFrameRateType } = await readVideoMetadata(src, signal, true);
  signal?.throwIfAborted();
  return { sourceFps, sourceFrameRateType };
}
function readVideoMetadata(src: string, signal: AbortSignal | undefined, measureFps: boolean): Promise<VideoMetadata> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video'); video.preload = 'metadata'; video.muted = true; video.playsInline = true; video.crossOrigin = 'anonymous';
    let done = false, frameRequest = 0, firstMediaTime = 0, lastMediaTime = 0, frames = 0;
    const timer = setTimeout(() => finish(new Error('Не удалось прочитать видео за 30 секунд.')), 30000);
    const abort = () => finish(new DOMException('Отменено', 'AbortError'));
    function finish(error?: Error) {
      if (done) return;
      done = true; clearTimeout(timer); signal?.removeEventListener('abort', abort);
      video.onloadedmetadata = null; video.onerror = null;
      if (frameRequest) video.cancelVideoFrameCallback(frameRequest);
      video.pause();
      const duration = video.duration, sourceFps = frames > 1 && lastMediaTime > firstMediaTime ? (frames - 1) / (lastMediaTime - firstMediaTime) : undefined;
      const sourceFrameRateType: SourceFrameRateType | undefined = sourceFps === undefined ? undefined : 'unknown';
      video.removeAttribute('src'); video.load();
      if (error) reject(error);
      else if (!Number.isFinite(duration) || duration <= 0) reject(new Error('Нужен видеофайл с конечной длительностью.'));
      else resolve({ duration, sourceFps, sourceFrameRateType });
    }
    signal?.addEventListener('abort', abort, { once: true });
    video.onloadedmetadata = () => {
      if (done) return;
      if (!measureFps || typeof video.requestVideoFrameCallback !== 'function') { finish(); return; }
      const measure = (_now: number, metadata: VideoFrameCallbackMetadata) => {
        if (done) return;
        if (frames === 0) firstMediaTime = metadata.mediaTime;
        frames++; lastMediaTime = metadata.mediaTime;
        if (frames >= 12 || lastMediaTime - firstMediaTime >= 2) finish();
        else frameRequest = video.requestVideoFrameCallback(measure);
      };
      frameRequest = video.requestVideoFrameCallback(measure);
      void video.play().catch(reason => finish(reason instanceof Error ? reason : new Error(String(reason))));
    };
    video.onerror = () => finish(new Error('Формат видео не поддерживается или ссылка недоступна (проверьте CORS).'));
    if (signal?.aborted) abort(); else { video.src = src; video.load(); }
  });
}
