# UI/tooltip

## Как работает и что сохранять

TooltipProvider, Root/Trigger/Content, delayDuration и portal; нельзя помещать обязательные действия только в tooltip.

## Блоки контента и режим редактора

Не делать tooltip редактируемой модалкой. Для редактирования текста открыть инспектор владельца, не держать pointer над недоступной подсказкой.

## Проверки и особые состояния

hover/focus, Escape, touch отсутствие hover, provider delays и portal positioning.

API и экспорты: [tooltip.tsx](tooltip.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
