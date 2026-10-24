# ProductShowcase

## Назначение и контракт

Каталог по линейкам, фильтр, карточки продуктов и coming-soon секции.

ProductShowcase требует products:Product[]. Экспортирует также LineHeader({line:ProductLine}) и LineFootnote({line:ProductLine}); все используют один id ProductShowcase. filter=all|LineId. На mobile snap-row 86% ширины карточки, с sm grid1fr/auto/1fr; max1300px. Есть отдельные ветки comingSoon и line layout.

## Особенности проверки

Сохранять все публичные экспорты семейства. Проверить все линии, all/filter, пустой products, comingSoon, grouping, product routes и translation templates. Не подсвечивать оба responsive дубликата; mobile scroll контейнер обрезает тень — нужен portal.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/ProductShowcase.dict.ts](v1/ProductShowcase.dict.ts)
- [v1/ProductShowcase.tsx](v1/ProductShowcase.tsx)

Прямые внешние импорты: `lucide-react`, `motion/react`, `react`, `react-router`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/LineFootnote.test.tsx](v1/LineFootnote.test.tsx)
- [v1/LineHeader.test.tsx](v1/LineHeader.test.tsx)
- [v1/ProductShowcase.test.tsx](v1/ProductShowcase.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

Дочерние документы:

- [LineFootnote.GUIDELINE.md](LineFootnote.GUIDELINE.md)
- [LineHeader.GUIDELINE.md](LineHeader.GUIDELINE.md)
<!-- docs-nav:end -->
