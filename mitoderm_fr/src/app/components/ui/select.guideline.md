# UI/select

## Как работает и что сохранять

Root/Group/Value; Trigger size sm/default; Content/Item/Label/Separator и Scroll buttons. Сохранить value/onValueChange, ItemText, placeholder, disabled.

## Блоки контента и режим редактора

Option label редактируется отдельно от value; не регистрировать selected display и portal item как два источника. Void/native ограничения не переносить на Radix без изучения DOM.

## Проверки и особые состояния

keyboard/typeahead, portal, selected state, long options, popup viewport, RTL, placeholder.

API и экспорты: [select.tsx](select.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
