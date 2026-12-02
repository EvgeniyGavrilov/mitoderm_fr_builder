# ProductCategories

## Назначение и контракт

Категории каталога с раскрываемыми карточками и ссылками на продукты.

Нет props. Category содержит line:LineId, title/line2/sub dict keys и shots:product ids. open:LineId|null допускает одну раскрытую карточку. Есть splitByUse для professional/home, AnimatePresence для содержимого. Grid1 → lg2; миниатюры grid2. В v2 карточки продуктов со ссылками видны до раскрытия категории.

## Особенности проверки

Не превращать вложенные Link в потомков button: сохранить разделение trigger/content. shots должен ссылаться на существующие продукты. Проверить open/close, переключение карточек, пустые use группы, отсутствующий продукт, line anchor, touch и full text при truncate. Каждая версия использует собственный словарь; v2 проверяется через публичный фасад с выбранной v2.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Component.dict.ts](v1/Component.dict.ts)
- [v1/Component.tsx](v1/Component.tsx)
- [v2/Component.dict.ts](v2/Component.dict.ts)
- [v2/Component.tsx](v2/Component.tsx)

Прямые внешние импорты: `lucide-react`, `motion/react`, `react`, `react-router`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/Component.test.tsx](v1/Component.test.tsx)
- [v2/Component.test.tsx](v2/Component.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
