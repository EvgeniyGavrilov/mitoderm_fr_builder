# UI/scroll-area

## Как работает и что сохранять

Root/Viewport/Scrollbar/Thumb и Corner; ScrollBar orientation меняет геометрию. Размер области задаёт потребитель.

## Блоки контента и режим редактора

Overlay обязан слушать внутренний scroll, а не только window; скрытый текст доступен через scrolling, не меняет clipping.

## Проверки и особые состояния

vertical/horizontal, keyboard/wheel/touch, long content, resize и сохранение native scroll semantics.

API и экспорты: [scroll-area.tsx](scroll-area.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
