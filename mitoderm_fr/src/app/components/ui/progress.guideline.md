# UI/progress

## Как работает и что сохранять

Radix Progress.Root props, value управляет transform ширины Indicator. null/undefined трактовку проверить, не подменять семантику indeterminate.

## Блоки контента и режим редактора

Процент — derived state, не редактируемая строка; отдельно описание процесса у владельца.

## Проверки и особые состояния

0/50/100, null, недопустимое значение, accessible min/max/value и reduced motion.

API и экспорты: [progress.tsx](progress.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
