# PageHeader

## Назначение и контракт

Общий заголовок страниц с уже переведёнными строками.

Обязательные kicker:string, title:string, intro:string. Собственного словаря нет; Motion mount-анимации. Контейнер1100px, title max860px clamp(2.4rem,5.5vw,4.4rem); top padding160px → lg192px под fixed Navbar. h1 семантически важен.

## Особенности проверки

Нельзя заменить title на обязательный объект без адаптера всех страниц. Не объединять три поля в одно HTML. Проверить длинный h1, один основной h1 страницы, RTL, начальную opacity и edit mode. Изменение props должно обновлять текст без remount.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/PageHeader.tsx](v1/PageHeader.tsx)

Прямые внешние импорты: `motion/react`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/PageHeader.test.tsx](v1/PageHeader.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
