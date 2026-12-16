# Footer

## Назначение и контракт

Навигация, продуктовые линейки, социальные ссылки и юридические страницы.

Нет props. getFooterDictionary выбирает зарегистрированную версию; общий FOOTER_COMPONENT_ID. Все версии получают productLines и исключают comingSoon. Год вычисляется. V1: logo 64px, py-20, desktop колонки 1.4fr/1fr/1fr/1fr. V2: logo 44px, py-10, золотая верхняя граница 4px, sm 2 и lg 4 колонки.

## Особенности проверки

VersionControl находится только в общей обёртке, не дублировать внутри версии. Части ссылок используют nav.* чужого словаря — явно показать scope изменения. Legal-row flex gap-6 не имеет flex-wrap: проверить длинные RU подписи на 320px. Сохранять все href, rel для external и семантику footer.

## Версия сборки

`BuildVersion.tsx` показывает версию из `src/app/build-version.json` во всех версиях footer.
Файл генерирует `scripts/update-build-version.mjs` из `mitoderm_fr/package.json`.
`scripts/deploy-vercel.sh` запускает генератор перед подготовкой `client`: последнее
число версии увеличивается на 1, версии в package.json и package-lock.json синхронизируются.
Режим `--check` генерирует текущую версию без увеличения. Не менять номер вручную в JSX
или сгенерированном JSON и не увеличивать его отдельно перед запуском деплой-скрипта.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Component.dict.ts](v1/Component.dict.ts)
- [v1/Component.tsx](v1/Component.tsx)
- [v2/Component.dict.ts](v2/Component.dict.ts)
- [v2/Component.tsx](v2/Component.tsx)
- [v3/Component.dict.ts](v3/Component.dict.ts)
- [v3/Component.tsx](v3/Component.tsx)
- [v4/Component.css](v4/Component.css)
- [v4/Component.dict.ts](v4/Component.dict.ts)
- [v4/Component.tsx](v4/Component.tsx)

Прямые внешние импорты: `lucide-react`, `react-router`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/Component.test.tsx](v1/Component.test.tsx)
- [v2/Component.test.tsx](v2/Component.test.tsx)
- [v3/Component.test.tsx](v3/Component.test.tsx)
- [v4/Component.test.tsx](v4/Component.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

Дочерние документы:

- [v4/MIGRATION.md](v4/MIGRATION.md)
<!-- docs-nav:end -->
