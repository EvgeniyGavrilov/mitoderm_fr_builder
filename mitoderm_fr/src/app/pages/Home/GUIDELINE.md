# Home

Общие правила — [контракт страниц](../GUIDELINES.md).
Публичный вход — [index.ts](index.ts), постоянный ID — [identity.json](identity.json).
Реализация текущей версии — [v1/Home.tsx](v1/Home.tsx).

При создании версии сохранять ID страницы и публичные экспорты. Контекст версии
находится рядом с реализацией в agent-context.json; prompts копируются без удаления.
Изменение файлов, регистрация версий и назначение URL принадлежат Go, не агенту.

Порядок секций — [components-list.json](v1/components-list.json).
Сохранять key, version, props, dataSource и hidden при операциях со списком.

Особенности композиции — [список Home v1](v1/README.md).

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

Дочерние документы:

- [v1/README.md](v1/README.md)
<!-- docs-nav:end -->
