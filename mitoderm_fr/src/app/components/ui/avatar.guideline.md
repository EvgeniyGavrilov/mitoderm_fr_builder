# UI/avatar

## Как работает и что сохранять

Avatar/AvatarImage/AvatarFallback сохраняют Radix image status, src, alt и задержку fallback. Размер и rounding принадлежат wrapper.

## Блоки контента и режим редактора

Имя и alt — поля сущности, инициалы — производное значение; картинка не text node.

## Проверки и особые состояния

успешная/ошибочная/медленная загрузка, новый src, initials и доступное имя.

API и экспорты: [avatar.tsx](avatar.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
