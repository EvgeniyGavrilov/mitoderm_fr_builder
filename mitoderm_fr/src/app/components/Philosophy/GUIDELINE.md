# Philosophy

## Назначение и контракт

Светлая секция философии бренда с цитатой и тремя показателями.

Нет props. stats=[12,100%,1] связаны с philo.stat.*; это фиксированные значения, не вычисление products.length. Paper background, container1100px, quote max920px clamp(1.9rem,4.4vw,3.4rem), line-height1.18. Grid1 → sm3 с gap-px. Motion whileInView once.

## Особенности проверки

Сохранять paper/ink contrast и 112→160px vertical padding. Шрифт заголовка наследуется от global h2. Проверить Google Fonts fallback, RU длинную цитату, HE, наблюдение viewport. Не менять число12 автоматически без продуктового решения.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Philosophy.dict.ts](v1/Philosophy.dict.ts)
- [v1/Philosophy.tsx](v1/Philosophy.tsx)

Прямые внешние импорты: `motion/react`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/Philosophy.test.tsx](v1/Philosophy.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
