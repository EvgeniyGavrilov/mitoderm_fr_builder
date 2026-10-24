# UI/command

## Как работает и что сохранять

CommandDialog использует Dialog, title/description defaults, Input/List/Empty/Group/Item и Shortcut. Сохранить value/onValueChange/filter/onSelect семантику cmdk.

## Блоки контента и режим редактора

Labels команд отдельно от command id/value; search input пользователя не сохраняется как copy. Toolbar не должен запускать команду.

## Проверки и особые состояния

поиск/empty, keyboard arrows/Enter, disabled items, dialog focus, локализация встроенных англоязычных defaults.

API и экспорты: [command.tsx](command.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
