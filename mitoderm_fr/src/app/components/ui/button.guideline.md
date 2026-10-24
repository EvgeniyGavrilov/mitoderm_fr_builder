# UI/button

## Как работает и что сохранять

buttonVariants задаёт default/destructive/outline/secondary/ghost/link и default/sm/lg/icon; Button поддерживает native button props и asChild Slot. По умолчанию h9, sm h8, lg h10.

## Блоки контента и режим редактора

Label — блок владельца; нельзя вкладывать toolbar/button в button. Select mode не выполняет onClick/submit.

## Проверки и особые состояния

disabled, type=submit/button, asChild Link, icon accessible name, onClick, loading у потребителя.

API и экспорты: [button.tsx](button.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
