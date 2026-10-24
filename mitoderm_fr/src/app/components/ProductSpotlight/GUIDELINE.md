# ProductSpotlight

## Назначение и контракт

Интерактивная сцена продуктов с подсветкой, hotspot и карточкой названия.

Нет props. Использует hotspots/hotspotsMobile и products, desktop/mobile base/glow assets. useSpotlightMask: refs для pointer/smoothing/RAF/canvas, пониженное разрешение маски SCALE=4, pointer events. useMedia выбирает раскладку. activeId/focus и boxRef управляют выделением. NamingChip отображает product name/subtitle и переход. BiospiculeShelf добавляет отдельные продуктовые изображения.

## Особенности проверки

Сохранять соответствие hotspots координатам каждой пары base/glow; cover/aspect ratio влияет на hit-area. RAF/canvas resize cleanup обязателен. Проверить coarse pointer, md boundary, keyboard focus, product not found и обе ориентации. Не добавлять overlay pointer interceptor, который запускает spotlight вместо выбора текста.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/ProductSpotlight.dict.ts](v1/ProductSpotlight.dict.ts)
- [v1/ProductSpotlight.tsx](v1/ProductSpotlight.tsx)

Прямые внешние импорты: `@imports/111.png`, `@imports/112.png`, `@imports/hero-mobile-base.png`, `@imports/hero-mobile-glow.png`, `react`, `react-router`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/ProductSpotlight.test.tsx](v1/ProductSpotlight.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
