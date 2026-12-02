# Logo

## Назначение и контракт

Официальный логотип из PNG с прозрачными полями.

Props height?:number (52 по умолчанию), className?:string. BOX x=.02,y=.31,w=.96,h=.34 задаёт окно в исходном квадратном изображении. canvas=height/BOX.h; размер рамки height × canvas*BOX.w. Внешний span role=img содержит accessible name; img декоративный alt="".

## Особенности проверки

Не заменять произвольным object-fit: пропорции crop критичны для знака и tagline. Проверить несколько height, clip и className. Часто вложен в Link Navbar: version selector/редакторный div внутри ссылки недопустимы.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Component.tsx](v1/Component.tsx)

Прямые внешние импорты: `@imports/Logo_white_copy_3-1.png`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/Component.test.tsx](v1/Component.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
