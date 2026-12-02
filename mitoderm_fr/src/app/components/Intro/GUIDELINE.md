# Intro

## Назначение и контракт

Текстовое вступление после визуального Hero и переход к коллекции.

Нет props. hero.badge, два title-фрагмента, hero.desc и hero.cta1; useLang, Link, Motion. Контейнер 900px; heading clamp(2.4rem,5.4vw,4.4rem), описание max620px. sm меняет направление CTA-группы.

## Особенности проверки

Ключи hero.* используются также другими компонентами: менять текст глобально осознанно. Проверить длинный заголовок и переносы, ссылку коллекции, contrast и отсутствие clip при подъёме текста в overflow-hidden секции.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Component.dict.ts](v1/Component.dict.ts)
- [v1/Component.tsx](v1/Component.tsx)

Прямые внешние импорты: `motion/react`, `react-router`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/Component.test.tsx](v1/Component.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
