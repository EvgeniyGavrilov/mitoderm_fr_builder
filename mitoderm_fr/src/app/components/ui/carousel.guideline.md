# UI/carousel

## Как работает и что сохранять

CarouselContext обязателен для Content/Item/Previous/Next. opts/plugins/orientation/setApi и CarouselApi — публичный контракт; canScrollPrev/Next обновляются событиями. Keyboard arrows прокручивают.

## Блоки контента и режим редактора

Блоки слайда имеют entity id; скрытые/offscreen экземпляры не получают overlay. При выборе текста временно исключить drag по нему.

## Проверки и особые состояния

horizontal/vertical, границы/loop, keyboard, reInit, cleanup listeners, resize после правки текста.

API и экспорты: [carousel.tsx](carousel.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
