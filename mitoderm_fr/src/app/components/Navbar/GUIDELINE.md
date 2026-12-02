# Navbar

## Назначение и контракт

Фиксированная навигация, mobile menu и переключатель языка.

Нет props. scrolled меняет фон/стили по scroll, open раскрывает mobile меню. Navbar fixed z50, внутренняя высота76px, max1400px. Desktop links и CTA видимы на lg; ниже — hamburger и LanguageSwitcher. Router location участвует в поведении меню.

## Особенности проверки

Сохранить якоря /#collection и /#contact, закрытие меню из текущих обработчиков и cleanup scroll. Проверить scroll top/away, каждую ссылку, mobile open/closed, route change и RTL. Изменение высоты требует согласовать scroll-mt всех секций.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Component.dict.ts](v1/Component.dict.ts)
- [v1/Component.tsx](v1/Component.tsx)

Прямые внешние импорты: `lucide-react`, `react`, `react-router`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/Component.test.tsx](v1/Component.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
