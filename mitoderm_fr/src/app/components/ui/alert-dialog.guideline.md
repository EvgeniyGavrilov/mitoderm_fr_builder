# UI/alert-dialog

## Как работает и что сохранять

Root/Trigger/Portal/Overlay/Content образуют единый Radix scope; Action и Cancel не взаимозаменяемы. Сохранить Title/Description, controlled open и focus возврат.

## Блоки контента и режим редактора

Выделять заголовок/описание/labels, не исполнять Action в select mode. Toolbar внутри допустимого modal focus scope.

## Проверки и особые состояния

Escape, Cancel/Action, focus trap, focus return, длинное описание и несколько диалогов.

API и экспорты: [alert-dialog.tsx](alert-dialog.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
