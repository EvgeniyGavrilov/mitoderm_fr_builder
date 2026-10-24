# UI/sheet

## Как работает и что сохранять

Root/Trigger/Close и Content side=right по умолчанию; стороны top/right/bottom/left, portal/overlay, заголовок/описание.

## Блоки контента и режим редактора

Уважаем focus trap; label/body редактируются внутри panel scope. В RTL side — физическая сторона, не автоматически end.

## Проверки и особые состояния

все side, width на320px, Escape/outside, фокус/scroll, длинный текст.

API и экспорты: [sheet.tsx](sheet.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
