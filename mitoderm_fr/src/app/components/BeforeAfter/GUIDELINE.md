# BeforeAfter: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Сравнение фотографий до/после с перелистыванием клинических кейсов.

Нет публичных props. cases содержит id, before/after, Localized treatment/note. index выбирает кейс, split начинается с 50; go циклически переключает кейс и сбрасывает split. moveTo ограничивает процент 0–100 и зеркалит координату для RTL. pointermove/pointerup подписаны на window и очищаются. Range input и кнопки дополняют drag. Сцена 300px, sm 420px, lg 520px; object-cover обрезает фото.

## Публичная точка входа и совместимость

Публичный импорт: `@components/BeforeAfter`. Реестр: [index.ts](./index.ts).
Идентификатор: `BEFORE_AFTER_COMPONENT_ID` = `BeforeAfter`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

Отдельные блоки case/<case.id>/treatment и note; labels trust.before/after/drag и accessible имена prev/next. Не связывать контент с числовым index. При selection текста отключать drag только в select/edit режиме; рамка подписи поверх clipping-сцены через overlay.

Буквальные ключи, найденные в реализации: `trust.after`, `trust.before`, `trust.drag`, `trust.next`, `trust.prev`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Локальная L не выполняет проверку общего L. Тексты кейсов — локальные данные, UI labels — dict. Не менять смысл до/после и не переставлять фото при редакторном выделении. Проверить split 0/50/100, RTL, pointer outside, все кейсы, keyboard, touch, alt и reset при версии.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [BeforeAfter.test.tsx](v1/BeforeAfter.test.tsx): BeforeAfter: translates labels, image descriptions, slider and both navigation buttons

```sh
npm test -- src/app/components/BeforeAfter/v1/BeforeAfter.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [BeforeAfter.tsx](v1/BeforeAfter.tsx)

```ts
type Case = {
  id: string;
  before: string;
  after: string;
  treatment: Localized;
  note: Localized;
};
```

```ts
function BeforeAfter()
```

Экспорты: `BeforeAfter`.

Внутренние функции для проверки при изменении: `L`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | useCallback, useEffect, useRef, useState | 18.3.1 |
| `lucide-react` | ChevronLeft, ChevronRight, MoveHorizontal | 0.487.0 |
| `@components/ImageWithFallback` | ImageWithFallback | внутренний модуль |
| `@i18n/i18n` | useLang, Localized | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-hairline`, `--mito-panel`, `--mito-gold`, `--mito-glow`, `--mito-on-gold`, `--mito-scrim`, `--mito-gold-soft`, `--font-body`, `--mito-cream`, `--font-display`, `--mito-text-faint`, `--mito-hairline-cream`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
overflow-hidden rounded-3xl
relative h-[300px] cursor-ew-resize select-none touch-none sm:h-[420px] lg:h-[520px]
absolute inset-0 h-full w-full object-cover
absolute inset-0
h-full w-full object-cover
pointer-events-none absolute inset-y-0 w-px
absolute top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full
pointer-events-none absolute bottom-4 start-4 rounded-full px-3 py-1 text-[0.62rem] uppercase tracking-[0.18em]
pointer-events-none absolute bottom-4 end-4 rounded-full px-3 py-1 text-[0.62rem] uppercase tracking-[0.18em]
sr-only
focus-ring h-1 w-full appearance-none
flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between lg:px-8
text-start
text-[1.02rem]
mt-1 text-[0.76rem] uppercase tracking-[0.18em]
flex items-center gap-4
hidden text-[0.66rem] uppercase tracking-[0.2em] sm:inline
flex items-center gap-2
focus-ring h-1.5 rounded-full transition-all
flex gap-2
focus-ring flex h-10 w-10 items-center justify-center rounded-full transition-colors
```
