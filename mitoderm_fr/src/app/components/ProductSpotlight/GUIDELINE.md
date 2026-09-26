# ProductSpotlight: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Интерактивная сцена продуктов с подсветкой, hotspot и карточкой названия.

Нет props. Использует hotspots/hotspotsMobile и products, desktop/mobile base/glow assets. useSpotlightMask: refs для pointer/smoothing/RAF/canvas, пониженное разрешение маски SCALE=4, pointer events. useMedia выбирает раскладку. activeId/focus и boxRef управляют выделением. NamingChip отображает product name/subtitle и переход. BiospiculeShelf добавляет отдельные продуктовые изображения.

## Публичная точка входа и совместимость

Публичный импорт: `@components/ProductSpotlight`. Реестр: [index.ts](./index.ts).
Идентификатор: `PRODUCT_SPOTLIGHT_COMPONENT_ID` = `ProductSpotlight`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

Product id + name/subtitle/learnmore; image alt — поле медиа-инспектора. В editor режиме фиксировать active hotspot и не закрывать chip при переводе курсора на toolbar. Геометрию изображений не зеркалить автоматически в RTL.

Буквальные ключи, найденные в реализации: `hero.imagealt`, `showcase.learnmore`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Сохранять соответствие hotspots координатам каждой пары base/glow; cover/aspect ratio влияет на hit-area. RAF/canvas resize cleanup обязателен. Проверить coarse pointer, md boundary, keyboard focus, product not found и обе ориентации. Не добавлять overlay pointer interceptor, который запускает spotlight вместо выбора текста.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [ProductSpotlight.test.tsx](v1/ProductSpotlight.test.tsx): ProductSpotlight: translates the main image and every hotspot accessible name; ProductSpotlight: translates the open naming chip without losing selection

```sh
npm test -- src/app/components/ProductSpotlight/v1/ProductSpotlight.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [ProductSpotlight.tsx](v1/ProductSpotlight.tsx)

```ts
type Point = { x: number; y: number };

type ShelfItem = { id: string; cx: number; base: number; h: number; w: number };
```

```ts
function ProductSpotlight()
```

Экспорты: `ProductSpotlight`.

Внутренние функции для проверки при изменении: `spotlightRadius`, `useSpotlightMask`, `useMedia`, `BiospiculeShelf`, `NamingChip`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | useEffect, useMemo, useRef, useState | 18.3.1 |
| `react-router` | Link | 7.13.0 |
| `@data/hotspots` | hotspots, hotspotsMobile, Hotspot | внутренний модуль |
| `@data/products` | products, Product | внутренний модуль |
| `@i18n/i18n` | useLang | внутренний модуль |
| `@imports/111.png` | heroBase | внутренний модуль |
| `@imports/112.png` | heroGlow | внутренний модуль |
| `@imports/hero-mobile-base.png` | heroBaseMobile | внутренний модуль |
| `@imports/hero-mobile-glow.png` | heroGlowMobile | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-glow-soft`, `--mito-panel`, `--mito-hairline`, `--mito-cream`, `--font-display`, `--mito-gold-soft`, `--font-body`, `--mito-text-muted`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
absolute inset-0 overflow-hidden
absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2
absolute inset-0 h-full w-full
pointer-events-none absolute inset-0 h-full w-full
absolute inset-0 hidden md:block
absolute outline-none
absolute inset-0 md:hidden
pointer-events-none absolute z-20 hidden -translate-x-1/2 -translate-y-full pb-4 md:block
pointer-events-none absolute inset-x-6 bottom-20 z-20 flex justify-center md:hidden
pointer-events-none absolute
pointer-events-none absolute inset-0
absolute
absolute inset-0
focus-ring pointer-events-auto block rounded-2xl px-5 py-3 text-center backdrop-blur-md
text-[1rem]
mt-0.5 text-[0.76rem]
mt-2 text-[0.66rem] uppercase tracking-[0.2em]
```
