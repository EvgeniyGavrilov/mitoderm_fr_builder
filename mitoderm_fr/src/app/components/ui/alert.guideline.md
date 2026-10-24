# UI/alert

## Как работает и что сохранять

Alert/AlertTitle/AlertDescription используют DOM props и cva alertVariants; role=alert важен для сообщения, variant меняет оформление.

## Блоки контента и режим редактора

Редактировать статическую формулировку, а не автоматически возникшую ошибку пользователя; не добавлять повторный live-region.

## Проверки и особые состояния

default/destructive, icon+description, длинный текст, screen-reader announcement без дубля.

API и экспорты: [alert.tsx](alert.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
