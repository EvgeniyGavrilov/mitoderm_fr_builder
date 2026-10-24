# ExocellMaskMain

## Назначение и контракт

EXOCELL MASK: текстовая секция и декоративная three.js сцена. Нет обязательных props. Использует общие данные exocell-mask; кнопка ведёт /product/exocell-mask. Сцена загружается динамически; mountScene возвращает teardown. Canvas aria-hidden и pointer-events:none, содержательный текст остаётся в DOM.

## Особенности проверки

Проверять fallback без WebGL, смену размера, DPR, скрытую вкладку/reduced motion, RAF и освобождение GPU-ресурсов. HE меняет направление текста, не геометрию упаковки. Диагностика изображений/материалов — по текущему scene.ts.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Component.css](v1/Component.css)
- [v1/Component.dict.ts](v1/Component.dict.ts)
- [v1/Component.tsx](v1/Component.tsx)
- [v1/scene.ts](v1/scene.ts)
- [v2/Component.css](v2/Component.css)
- [v2/Component.dict.ts](v2/Component.dict.ts)
- [v2/Component.tsx](v2/Component.tsx)
- [v2/scene.ts](v2/scene.ts)

Прямые внешние импорты: `react`, `react-router`, `three`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [Component.test.tsx](Component.test.tsx)
- [v1/Component.test.tsx](v1/Component.test.tsx)
- [v1/scene.test.ts](v1/scene.test.ts)
- [v2/Component.test.tsx](v2/Component.test.tsx)
- [v2/scene.test.ts](v2/scene.test.ts)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
