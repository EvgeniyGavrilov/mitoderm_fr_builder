# ImageWithFallback

## Назначение и контракт

ImageWithFallback — img с визуальной заглушкой при ошибке.

Принимает React.ImgHTMLAttributes<HTMLImageElement>. didError переводит img в div с SVG-заглушкой; src/alt/style/className отделены от rest. Основной onError заменён внутренним handleError.

## Особенности проверки

didError не сбрасывается при смене src, пользовательский onError в успешной ветке не вызывается внутренним handler. Error alt фиксирован английским. Проверить replacement src после ошибки, сохранение class/style/loading, отсутствие бесконечной ошибки и оригинальную accessible семантику.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/ImageWithFallback.tsx](v1/ImageWithFallback.tsx)

Прямые внешние импорты: `react`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/ImageWithFallback.test.tsx](v1/ImageWithFallback.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
