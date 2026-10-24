# UI/pagination

## Как работает и что сохранять

Pagination nav, Content ul, Item li; Link принимает isActive,size и anchor props. Previous/Next/Ellipsis имеют служебные подписи.

## Блоки контента и режим редактора

Номер страницы производный, href требует бизнес-маршрута; редактировать только шаблоны Previous/Next и accessible copy.

## Проверки и особые состояния

aria-current, href, previous/next границы, длинная локализация, mobile overflow.

API и экспорты: [pagination.tsx](pagination.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
