# UI/dialog

## Как работает и что сохранять

Radix Root open/defaultOpen/onOpenChange, Content с portal и overlay, Title/Description и Close. Не разделять Trigger/Content между несовместимыми версиями контекста.

## Блоки контента и режим редактора

Текст выбирается в dialog scope; editor toolbar не должен быть за пределами focus trap или закрывать окно.

## Проверки и особые состояния

focus trap/return, Escape/outside interaction, nested dialog, title/description ids, scroll на малом экране.

API и экспорты: [dialog.tsx](dialog.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
