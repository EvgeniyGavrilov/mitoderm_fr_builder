# UI/breadcrumb

## Как работает и что сохранять

Nav → ol → li, Link через a или Slot, Page с aria-current; Separator и Ellipsis декоративно/семантически отличаются.

## Блоки контента и режим редактора

Labels и href раздельны. Не добавлять div внутрь ol и не изменять порядок ancestors редактором текста.

## Проверки и особые состояния

текущая страница, длинный путь, keyboard links, aria-current, RTL separators.

API и экспорты: [breadcrumb.tsx](breadcrumb.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
