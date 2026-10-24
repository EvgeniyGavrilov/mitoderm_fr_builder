# UI/aspect-ratio

## Как работает и что сохранять

Props Radix AspectRatio.Root, прежде всего ratio и children; не добавлять размеры текста внутрь геометрии изображения.

## Блоки контента и режим редактора

Текст в изображении не редактировать; дети могут регистрировать свои отдельные semantic blocks.

## Проверки и особые состояния

ratio 1 и16/9, узкий parent, image loading, сохранение высоты без сдвига.

API и экспорты: [aspect-ratio.tsx](aspect-ratio.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
