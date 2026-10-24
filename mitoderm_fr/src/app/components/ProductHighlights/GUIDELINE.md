# ProductHighlights

## Назначение и контракт

Список преимуществ выбранного товара. `highlights: Product["highlights"]` обязателен.
`withBottomSpacing?: boolean` по умолчанию true: секция сохраняет нижний отступ
при самостоятельном использовании. Это свойство компоновки, не зависимость от страницы.

React рендерит список; lucide-react Check — декоративная иконка. Своего состояния нет.
Пустой массив оставляет заголовок и пустой ul, как у исходной страницы.

## Особенности проверки

Проверять пустые highlights и withBottomSpacing=false; изменение отступа не должно зависеть от имени страницы или скрытого DOM соседей.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Component.css](v1/Component.css)
- [v1/Component.dict.ts](v1/Component.dict.ts)
- [v1/Component.tsx](v1/Component.tsx)

Прямые внешние импорты: `lucide-react`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/Component.test.tsx](v1/Component.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
