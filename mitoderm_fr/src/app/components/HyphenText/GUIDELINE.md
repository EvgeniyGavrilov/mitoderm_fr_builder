# HyphenText

## Назначение и контракт

Типографическая обработка дефиса в названиях продуктов.

Обязательный children:string. split только по ASCII дефису; фрагменты текста остаются inline, дефис получает font-body, weight 400, verticalAlign .06em и padding .06em. Строка без дефиса возвращается напрямую во Fragment.

## Особенности проверки

Нельзя расширить children до ReactNode без обработки split. Не переводить дефис в математический минус и не менять Unicode dash. Проверить 0/1/несколько/краевые дефисы, RTL и inline размещение. div/селект среди фрагментов ломает типографику: showVersionControl=false для такого сценария.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/HyphenText.tsx](v1/HyphenText.tsx)

Прямые внешние импорты: `react`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/HyphenText.test.tsx](v1/HyphenText.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
