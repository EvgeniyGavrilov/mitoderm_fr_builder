# Footer

## Назначение и контракт

Навигация, продуктовые линейки, социальные ссылки и юридические страницы.

Нет props. getFooterDictionary выбирает зарегистрированную версию; общий FOOTER_COMPONENT_ID. Все версии получают productLines и исключают comingSoon. Год вычисляется. V1: logo 64px, py-20, desktop колонки 1.4fr/1fr/1fr/1fr. V2: logo 44px, py-10, золотая верхняя граница 4px, sm 2 и lg 4 колонки.

## Особенности проверки

VersionControl находится только в общей обёртке, не дублировать внутри версии. Части ссылок используют nav.* чужого словаря — явно показать scope изменения. Legal-row flex gap-6 не имеет flex-wrap: проверить длинные RU подписи на 320px. Сохранять все href, rel для external и семантику footer.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Footer.dict.ts](v1/Footer.dict.ts)
- [v1/Footer.tsx](v1/Footer.tsx)
- [v2/Footer.dict.ts](v2/Footer.dict.ts)
- [v2/Footer.tsx](v2/Footer.tsx)
- [v3/Footer.dict.ts](v3/Footer.dict.ts)
- [v3/Footer.tsx](v3/Footer.tsx)
- [v4/Footer.css](v4/Footer.css)
- [v4/Footer.dict.ts](v4/Footer.dict.ts)
- [v4/Footer.tsx](v4/Footer.tsx)

Прямые внешние импорты: `lucide-react`, `react-router`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/Footer.test.tsx](v1/Footer.test.tsx)
- [v2/Footer.test.tsx](v2/Footer.test.tsx)
- [v3/Footer.test.tsx](v3/Footer.test.tsx)
- [v4/Footer.test.tsx](v4/Footer.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

Дочерние документы:

- [v4/MIGRATION.md](v4/MIGRATION.md)
<!-- docs-nav:end -->
