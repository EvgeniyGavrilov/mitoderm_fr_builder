# BeforeAfter

## Назначение и контракт

Сравнение фотографий до/после с перелистыванием клинических кейсов.

Нет публичных props. cases содержит id, before/after, Localized treatment/note. index выбирает кейс, split начинается с 50; go циклически переключает кейс и сбрасывает split. moveTo ограничивает процент 0–100 и зеркалит координату для RTL. pointermove/pointerup подписаны на window и очищаются. Range input и кнопки дополняют drag. Сцена 300px, sm 420px, lg 520px; object-cover обрезает фото.

## Особенности проверки

Локальная L не выполняет проверку общего L. Тексты кейсов — локальные данные, UI labels — dict. Не менять смысл до/после и не переставлять фото при редакторном выделении. Проверить split 0/50/100, RTL, pointer outside, все кейсы, keyboard, touch, alt и reset при версии.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/BeforeAfter.dict.ts](v1/BeforeAfter.dict.ts)
- [v1/BeforeAfter.tsx](v1/BeforeAfter.tsx)

Прямые внешние импорты: `lucide-react`, `react`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/BeforeAfter.test.tsx](v1/BeforeAfter.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
