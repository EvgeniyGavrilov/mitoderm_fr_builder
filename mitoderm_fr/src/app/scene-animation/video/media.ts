import { editorFetch } from '../../auth/api';
import type { SceneSource } from '../objectSchema';

export function resolveVideoURL(src: string, source?: SceneSource) {
  if (!src.startsWith('./media/')) return src;
  if (!source) throw new Error('Для локального видео не указан компонент-владелец.');
  const path = `/src/app/components/${source.componentId}/${source.version}/${src.slice(2)}`;
  if (import.meta.env.DEV) return path;
  return `${import.meta.env.BASE_URL}scene-media/${source.componentId}/${source.version}/${src.slice(8)}`;
}
export async function uploadVideo(file: File, source: SceneSource, signal?: AbortSignal) {
  if (!/\.(mp4|webm)$/i.test(file.name) || file.size > 200 * 1024 * 1024 || file.size === 0) throw new Error('Выберите MP4 или WebM до 200 МБ.');
  const query = new URLSearchParams({ componentId: source.componentId, version: source.version });
  const response = await editorFetch(`/ui-builder/components/scene/video?${query}`, { method: 'POST', body: file, signal, headers: { 'Content-Type': 'application/octet-stream' } });
  if (!response.ok) throw new Error(`Не удалось сохранить видео в компонент (${response.status}).`);
  const result = await response.json();
  if (typeof result.src !== 'string' || !/^\.\/media\/[a-f0-9]+\.(mp4|webm)$/.test(result.src)) throw new Error('Некорректный ответ загрузки видео.');
  return result.src as string;
}
export function videoMetadata(src: string, signal?: AbortSignal): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video'); video.preload = 'metadata'; video.muted = true; video.playsInline = true; video.crossOrigin = 'anonymous';
    const timer = setTimeout(() => finish(new Error('Не удалось прочитать видео за 30 секунд.')), 30000);
    const abort = () => finish(new DOMException('Отменено', 'AbortError'));
    function finish(error?: Error) {
      clearTimeout(timer); signal?.removeEventListener('abort', abort); video.onloadedmetadata = null; video.onerror = null;
      const duration = video.duration; video.removeAttribute('src'); video.load();
      if (error) reject(error); else if (!Number.isFinite(duration) || duration <= 0) reject(new Error('Нужен видеофайл с конечной длительностью.')); else resolve(duration);
    }
    signal?.addEventListener('abort', abort, { once: true });
    video.onloadedmetadata = () => finish(); video.onerror = () => finish(new Error('Формат видео не поддерживается или ссылка недоступна (проверьте CORS).'));
    if (signal?.aborted) abort(); else { video.src = src; video.load(); }
  });
}
