# MyNewComponent1

## Назначение и контракт

Декоративная секция с текстом, CSS-сферами и версиями из index.ts. Вариант с three.js добавляет canvas с частицами; CSS/DOM остаются fallback. Нет обязательных props.

## Особенности проверки

Сохранить источник трёх текстовых блоков, responsive/RTL и reduced motion. Для GPU-слоя проверять cleanup и отсутствие canvas в accessibility tree. preview-fixtures/content-migration — данные сценариев, не доказательство готового CMS.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Component.css](v1/Component.css)
- [v1/Component.dict.ts](v1/Component.dict.ts)
- [v1/Component.tsx](v1/Component.tsx)
- [v2/Component.css](v2/Component.css)
- [v2/Component.dict.ts](v2/Component.dict.ts)
- [v2/Component.tsx](v2/Component.tsx)
- [v2/ParticleBackground.tsx](v2/ParticleBackground.tsx)
- [v2/particleScene.ts](v2/particleScene.ts)

Прямые внешние импорты: `react`, `three`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [Component.test.tsx](Component.test.tsx)
- [v1/Component.test.tsx](v1/Component.test.tsx)
- [v2/Component.test.tsx](v2/Component.test.tsx)
- [v2/ParticleBackground.test.tsx](v2/ParticleBackground.test.tsx)
- [v2/particleScene.test.ts](v2/particleScene.test.ts)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
