# UI/table

## Как работает и что сохранять

Table сохраняет table, Header/Body/Footer/Row/Head/Cell/Caption — правильные теги. Не изменять colSpan/rowSpan/scope и передаваемые DOM props.

## Блоки контента и режим редактора

Регистрация на th/td или содержимом; div между tr/td запрещён. Измерять ячейки при горизонтальном scroll; текстовая копия в overlay не второй доступный cell.

## Проверки и особые состояния

узкий viewport, horizontal scroll, заголовки/scope, rowspan, длинные данные, keyboard links в cells.

API и экспорты: [table.tsx](table.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
