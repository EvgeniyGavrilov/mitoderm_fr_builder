# SpotlightImageMask

## Назначение и контракт

Полноэкранная canvas-маска между двумя изображениями.

Обязательны imgBottomSrc и imgTopSrc:string; radius=120, followDelay=140ms, className="". Canvas высотой window.innerHeight, ширина по aspect ratio верхнего изображения; DPR scaling. Глобальный mousemove, document mouseleave, ResizeObserver и RAF очищаются. Сглаживание зависит от deltaTime.

## Особенности проверки

Нет image onerror, загрузочный isLoaded не сбрасывается в начале эффекта; проверять смену src/ошибку и вечный skeleton. Высота100vh отличается от Hero100svh. Нужны реальные DPR/resize/memory/touch tests, jsdom не проверяет изображение canvas.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/SpotlightImageMask.tsx](v1/SpotlightImageMask.tsx)
- [v2/Component.css](v2/Component.css)
- [v2/Component.dict.ts](v2/Component.dict.ts)
- [v2/Component.tsx](v2/Component.tsx)

Прямые внешние импорты: `framer-motion`, `react`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/SpotlightImageMask.test.tsx](v1/SpotlightImageMask.test.tsx)
- [v2/Component.test.tsx](v2/Component.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
