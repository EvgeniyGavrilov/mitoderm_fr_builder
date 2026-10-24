# UI/accordion

## Как работает и что сохранять

Radix Root определяет single/multiple, value/defaultValue/onValueChange; Item требует устойчивый value. Trigger и Content сохраняют связь, keyboard и data-state анимации высоты.

## Блоки контента и режим редактора

title/body принадлежат владельцу контента; выбрать скрытое тело можно после раскрытия, не менять value при редактировании label.

## Проверки и особые состояния

single/multiple, collapsible, disabled, keyboard, открытая высота после длинного текста.

API и экспорты: [accordion.tsx](accordion.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
