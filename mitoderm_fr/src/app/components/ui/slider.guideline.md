# UI/slider

## Как работает и что сохранять

Radix Root defaultValue/value arrays, min=0,max=100; количество Thumb берётся из value/defaultValue либо [min,max]. Сохранить step/orientation/onValueChange/onValueCommit.

## Блоки контента и режим редактора

Числа — состояние формы, не copy. Подписи значения могут редактировать формат, но не фактическое число.

## Проверки и особые состояния

single/range arrays, empty/invalid, keyboard, min/max/step, disabled, orientation, accessible labels каждого thumb.

API и экспорты: [slider.tsx](slider.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
