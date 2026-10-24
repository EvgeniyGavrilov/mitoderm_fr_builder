# UI/textarea

## Как работает и что сохранять

Native textarea props, value/defaultValue/onChange, rows и resize. min-height16 utility; не подменять controlled value children-текстом.

## Блоки контента и режим редактора

Пользовательский текст не CMS. placeholder/help/label через внешний binding, overlay не вставлять внутрь textarea.

## Проверки и особые состояния

много строк, IME, selection, resize, disabled/invalid и длинный placeholder.

API и экспорты: [textarea.tsx](textarea.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
