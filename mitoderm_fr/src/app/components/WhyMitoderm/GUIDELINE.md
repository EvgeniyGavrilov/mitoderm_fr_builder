# WhyMitoderm

## Назначение и контракт

Три аргумента бренда в нумерованных карточках.

Нет props. reasons содержит фиксированные01/02/03 и why.N.title/body. why.index отдельный section index. Max1300px, grid1 → sm2 → lg3, карточки p9 rounded3xl, heading clamp(2.2rem,5vw,3.6rem).

## Особенности проверки

Не выводить номер из позиции после произвольной сортировки без migration blockId. Проверить пустые/длинные тексты, 1/2/3 колонки и карточку3 на sm, heading hierarchy и фон/контраст.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/WhyMitoderm.dict.ts](v1/WhyMitoderm.dict.ts)
- [v1/WhyMitoderm.tsx](v1/WhyMitoderm.tsx)

Прямые внешние импорты: `motion/react`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/WhyMitoderm.test.tsx](v1/WhyMitoderm.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
