# SpecialistDetail

Общие правила — [контракт страниц](../GUIDELINES.md).
Публичный вход — [index.ts](index.ts), постоянный ID — [identity.json](identity.json).
Реализация текущей версии — [v1/SpecialistDetail.tsx](v1/SpecialistDetail.tsx).

При создании версии сохранять ID страницы и публичные экспорты. Контекст версии
находится рядом с реализацией в agent-context.json; prompts копируются без удаления.
Изменение файлов, регистрация версий и назначение URL принадлежат Go, не агенту.

Собственные переводы — [v1/SpecialistDetail.dict.ts](v1/SpecialistDetail.dict.ts).
Не переносить сюда словари вложенных компонентов.

Текущая версия содержит собственную разметку страницы. До выделения управляемых секций
[v1/components-list.json](v1/components-list.json) остаётся пустым списком: он не заменяет
и не удаляет содержимое TSX. Выделение секций — отдельная миграция.

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
