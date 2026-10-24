# UI/navigation-menu

## Как работает и что сохранять

Root viewport=true по умолчанию; List/Item/Trigger/Content/Link/Indicator/Viewport и navigationMenuTriggerStyle. Radix CSS-переменные управляют размерами viewport.

## Блоки контента и режим редактора

Текст пунктов и ссылок отделён от href/value; overlay пересчитывается после открытия и анимации viewport.

## Проверки и особые состояния

viewport true/false, keyboard links, collision, длинное меню, md absolute layout и RTL.

API и экспорты: [navigation-menu.tsx](navigation-menu.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
