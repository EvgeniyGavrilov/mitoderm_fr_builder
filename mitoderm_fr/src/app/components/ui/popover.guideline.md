# UI/popover

## Как работает и что сохранять

Radix Root/Trigger/Content/Anchor; align/sideOffset и portal/collision сохраняются. Не превращать в независимый absolute box.

## Блоки контента и режим редактора

Overlay текста внутри portal использует реальные client rect; выбор не должен закрывать по outside click.

## Проверки и особые состояния

open controlled, Escape, focus return, anchor scroll/resize, viewport edges.

API и экспорты: [popover.tsx](popover.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
