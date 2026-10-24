# UI/context-menu

## Как работает и что сохранять

Radix Root/Trigger/Content/Portal, checkbox/radio items и Sub scope. Item добавляет inset и variant default/destructive. Сохранять onSelect, disabled, indicator.

## Блоки контента и режим редактора

Select-mode редактора должен иметь приоритет, не открывать одновременно нативное/контекстное меню. Текстовые labels не value.

## Проверки и особые состояния

right click, keyboard context menu, submenu focus, checkbox/radio state, touch стратегия.

API и экспорты: [context-menu.tsx](context-menu.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
