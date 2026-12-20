/** Full-file loading is opt-in: a Blob URL prevents later HTTP range requests. */
const locks = new Map<HTMLElement, { count: number; value: string; priority: string }>();
function lock(element: HTMLElement) {
  const previous = locks.get(element);
  if (previous) previous.count++;
  else {
    locks.set(element, { count: 1, value: element.style.getPropertyValue('overflow'), priority: element.style.getPropertyPriority('overflow') });
    element.style.setProperty('overflow', 'hidden', 'important');
  }
  return () => {
    const state = locks.get(element); if (!state || --state.count) return;
    if (state.value) element.style.setProperty('overflow', state.value, state.priority); else element.style.removeProperty('overflow');
    locks.delete(element);
  };
}
export function createVideoPreload() {
  const abort = new AbortController(), urls: string[] = [], releases = [lock(document.documentElement)];
  let loading = true, disposed = false, root: HTMLElement | null = null;
  let releaseRoot: (() => void) | undefined;
  const notice = document.createElement('div');
  notice.dataset.sceneVideoBackdrop = 'loading'; notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite');
  notice.textContent = 'Загрузка видео…';
  Object.assign(notice.style, { position: 'fixed', top: '45%', left: '50%', transform: 'translate(-50%,-50%)', zIndex: '2147483000', padding: '20px 28px', borderRadius: '12px', background: '#181818', color: '#fff', font: '16px sans-serif', maxWidth: '85vw', textAlign: 'center' });
  document.body.append(notice);
  const prevent = (event: Event) => {
    if (event.target instanceof Element && event.target.closest('.scene-editor,[data-editor-tools]')) return;
    if (event instanceof KeyboardEvent && (!['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)
      || event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable=true]'))) return;
    event.preventDefault();
  };
  for (const type of ['wheel', 'touchmove', 'keydown']) window.addEventListener(type, prevent, { passive: false, capture: true });
  const timeout = setTimeout(() => abort.abort(new Error('Время загрузки видео истекло. Проверьте соединение и обновите страницу.')), 120000);
  function unlock() {
    loading = false; clearTimeout(timeout);
    releaseRoot?.(); releaseRoot = undefined; root = null;
    releases.splice(0).forEach(release => release());
    for (const type of ['wheel', 'touchmove', 'keydown']) window.removeEventListener(type, prevent, true);
  }
  function attach(media: HTMLVideoElement, url: string) {
    return new Promise<void>((resolve, reject) => {
      const done = (error?: unknown) => {
        media.removeEventListener('loadeddata', ready); media.removeEventListener('error', failed); abort.signal.removeEventListener('abort', cancelled);
        error ? reject(error) : resolve();
      };
      const ready = () => done(), failed = () => done(new Error('Не удалось декодировать видео. Проверьте формат файла.'));
      const cancelled = () => done(abort.signal.reason);
      if (abort.signal.aborted) { cancelled(); return; }
      media.addEventListener('loadeddata', ready); media.addEventListener('error', failed); abort.signal.addEventListener('abort', cancelled, { once: true });
      media.src = url; media.load();
    });
  }
  return {
    get loading() { return loading; },
    source(index: number) { return urls[index]; },
    setRoot(next: HTMLElement | null) {
      if (next === root) return;
      releaseRoot?.(); releaseRoot = undefined; root = next;
      if (loading && next) releaseRoot = lock(next);
    },
    async load(media: HTMLVideoElement[], sources: string[]) {
      try {
        await Promise.all(sources.map(async (source, index) => {
          const response = await fetch(source, { signal: abort.signal, credentials: 'same-origin' });
          if (!response.ok) throw new Error(`Не удалось загрузить видео (${response.status}).`);
          const blob = await response.blob(); abort.signal.throwIfAborted();
          if (!blob.size) throw new Error('Загружен пустой видеофайл.');
          urls[index] = URL.createObjectURL(blob);
        }));
        notice.textContent = 'Подготовка видео…';
        await Promise.all(media.map((video, index) => attach(video, urls[index])));
        abort.signal.throwIfAborted(); unlock(); notice.remove();
      } catch (error) {
        abort.abort(); unlock();
        if (!disposed) {
          notice.setAttribute('role', 'alert');
          notice.textContent = error instanceof Error ? error.message : 'Ошибка загрузки видео.';
          const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Закрыть';
          close.style.cssText = 'display:block;margin:12px auto 0;padding:6px 12px'; close.onclick = () => notice.remove(); notice.append(close);
        }
        throw error;
      }
    },
    dispose() { disposed = true; abort.abort(); unlock(); notice.remove(); urls.forEach(url => URL.revokeObjectURL(url)); },
  };
}
