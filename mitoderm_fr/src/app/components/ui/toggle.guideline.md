# UI/toggle

## Как работает и что сохранять

Radix Toggle.Root + cva toggleVariants. Сохранять pressed/defaultPressed/onPressedChange, variant и size. Это не switch с бизнес-сохранением.

## Блоки контента и режим редактора

Выбирать label без изменения pressed в select mode; icon-only имеет отдельный accessible label.

## Проверки и особые состояния

pressed/unpressed, keyboard, disabled, cva sizes/variants, accessible name.

API и экспорты: [toggle.tsx](toggle.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
