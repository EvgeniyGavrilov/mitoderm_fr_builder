# CTA

## Назначение и контракт

Форма обращения для профессионального партнёрства.

Нет props. email и sent — локальный state. submit вызывает preventDefault и при непустом email показывает благодарность; HTTP-запроса и реального сохранения заявки нет. Native input type=email required задаёт базовую валидацию. Контейнер 760px, форма max-w-md, mobile column → sm row.

## Особенности проверки

Смена версии сбрасывает email/sent. Добавляя backend, определить loading/error/success, повторную отправку и controlled контракт; не считать текущий sent подтверждением сервера. Проверить пустой/ошибочный email, благодарность на EN/RU/HE и кнопку при длинной подписи.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/CTA.dict.ts](v1/CTA.dict.ts)
- [v1/CTA.tsx](v1/CTA.tsx)
- [v2/CTA.css](v2/CTA.css)
- [v2/CTA.dict.ts](v2/CTA.dict.ts)
- [v2/CTA.tsx](v2/CTA.tsx)

Прямые внешние импорты: `lucide-react`, `motion/react`, `react`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/CTA.test.tsx](v1/CTA.test.tsx)
- [v2/CTA.test.tsx](v2/CTA.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

Дочерние документы:

- [v2/MIGRATION.md](v2/MIGRATION.md)
<!-- docs-nav:end -->
