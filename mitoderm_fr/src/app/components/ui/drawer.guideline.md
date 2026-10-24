# UI/drawer

## Как работает и что сохранять

Root и compound exports используют Vaul, direction влияет на края/скругление и drag. Не заменять drawer обычным div с теми же classNames.

## Блоки контента и режим редактора

При редактировании label/body не начинать swipe-to-close; toolbar привязан к панели, а не к фоновому viewport.

## Проверки и особые состояния

все используемые directions, drag threshold, focus, mobile keyboard, длинный контент и scroll.

API и экспорты: [drawer.tsx](drawer.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
