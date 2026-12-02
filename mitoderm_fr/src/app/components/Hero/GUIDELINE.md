# Hero

## Назначение и контракт

Полноэкранная декоративная входная сцена с ProductSpotlight.

Нет props и собственного словаря. Relative контейнер min-height 100svh, flex-column justify-end, overflow-hidden обеспечивает геометрию absolute дочерней сцены. Motion анимирует стрелку; главный интерактив находится в ProductSpotlight.

## Особенности проверки

Не заменять relative контейнер Fragment и не выносить absolute сцену из него. Preserve hero navigation/anchor из исходника. Проверить маленькую высоту, mobile browser chrome, viewport/safe area, отсутствие картинки; редакторные controls не должны участвовать в расчёте высоты сцены.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Component.tsx](v1/Component.tsx)

Прямые внешние импорты: `lucide-react`, `motion/react`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/Component.test.tsx](v1/Component.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
