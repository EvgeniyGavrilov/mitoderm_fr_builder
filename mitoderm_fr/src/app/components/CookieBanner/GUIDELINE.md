# CookieBanner

## Назначение и контракт

Уведомление о выборе категории analytics.

Нет props. На mount читает mito-cookie-consent; отсутствие значения открывает баннер. answer записывает accepted/declined и скрывает. Ошибка чтения оставляет баннер скрытым. role=dialog, fixed bottom-4, z=60, max-width 560px. Ссылка privacy закрывает баннер без записи выбора.

## Особенности проверки

Заявленный consent gate сам по себе не доказывает блокировку analytics: проверить интеграции отдельно. Существующий dialog не является полноценным modal focus-trap. Не добавлять trap без проверки фона и Escape. Проверить accepted/declined, reload, отсутствие записи, ошибки storage и privacy link.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/CookieBanner.dict.ts](v1/CookieBanner.dict.ts)
- [v1/CookieBanner.tsx](v1/CookieBanner.tsx)

Прямые внешние импорты: `motion/react`, `react`, `react-router`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/CookieBanner.test.tsx](v1/CookieBanner.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
