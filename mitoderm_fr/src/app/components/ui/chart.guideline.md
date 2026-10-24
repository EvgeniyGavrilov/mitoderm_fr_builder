# UI/chart

## Как работает и что сохранять

ChartConfig связывает ключи данных с label/icon и color либо theme. ChartContainer создаёт scope/id и ResponsiveContainer; ChartStyle генерирует scoped CSS. Сохранить payload/nameKey/labelKey/formatter интерфейсы.

## Блоки контента и режим редактора

Редактировать подписи config, не численные значения, оси и tooltip DOM как обычный copy. SVG/canvas anchor через overlay; CSS colors не принимать произвольно из недоверенного текста.

## Проверки и особые состояния

пустой payload, несколько графиков, theme, formatter, responsive parent с ненулевой высотой, config key mismatch.

API и экспорты: [chart.tsx](chart.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
