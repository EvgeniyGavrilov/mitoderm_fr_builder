# UI/use-mobile

## Как работает и что сохранять

MOBILE_BREAKPOINT=768, matchMedia(max-width767px), первоначальный undefined возвращается как false; effect обновляет innerWidth и очищает listener.

## Блоки контента и режим редактора

Нет DOM/текста. Изменение breakpoint влияет на sidebar и preview geometry, не создаёт selectable block.

## Проверки и особые состояния

767/768, matchMedia change, cleanup, отсутствие window при server render, first-render mismatch.

API и экспорты: [use-mobile.ts](use-mobile.ts). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
