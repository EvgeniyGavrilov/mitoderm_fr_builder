# SpotlightImageMask: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Полноэкранная canvas-маска между двумя изображениями.

Обязательны imgBottomSrc и imgTopSrc:string; radius=120, followDelay=140ms, className="". Canvas высотой window.innerHeight, ширина по aspect ratio верхнего изображения; DPR scaling. Глобальный mousemove, document mouseleave, ResizeObserver и RAF очищаются. Сглаживание зависит от deltaTime.

## Публичная точка входа и совместимость

Публичный импорт: `@components/SpotlightImageMask`. Реестр: [index.ts](./index.ts).
Идентификатор: `SPOTLIGHT_IMAGE_MASK_COMPONENT_ID` = `SpotlightImageMask`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

В canvas нет выбираемых DOM-текстов. Не распознавать текст с картинки как блок. Изображения/alt будущего fallback — поля медиа-схемы; overlay поверх canvas, глобальный mousemove не должен реагировать на редактирование панели.

Буквальные ключи, найденные в реализации: нет; текст приходит из props, данных или динамически вычисляемых ключей.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Исходник импортирует framer-motion при отсутствии прямого dependency — долг. Нет image onerror, загрузочный isLoaded не сбрасывается в начале эффекта; проверять смену src/ошибку и вечный skeleton. Высота100vh отличается от Hero100svh. Нужны реальные DPR/resize/memory/touch tests, jsdom не проверяет изображение canvas.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [SpotlightImageMask.test.tsx](v1/SpotlightImageMask.test.tsx): SpotlightImageMask: preserves its decorative canvas across language switches (no text keys)

```sh
npm test -- src/app/components/SpotlightImageMask/v1/SpotlightImageMask.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [SpotlightImageMask.tsx](v1/SpotlightImageMask.tsx)

```ts
interface SpotlightImageMaskProps {
  imgBottomSrc: string; // Фото с продуктами,где каждый продукт выделен золотой подсветкой. Становится видной при наведении курсора на canvas
  imgTopSrc: string;    // Фото с продуктами и без подсветки. Видно изначально, при наведении становится прозрачным в области курсора с радиусом
  radius?: number;      // Радиус маски. При наведении курсора на canvas с imgBottomSrc и imgTopSrc в заданном радиусе видна нажняя картинка imgBottomSrc, которая плавно переходит по краям в верзнюю imgTopSrc
  followDelay?: number; // Время сглаживания в мс; 0 — без отставания
  className?: string;
}
```

```ts
function SpotlightImageMask({
  imgBottomSrc,
  imgTopSrc,
  radius = 120,
  followDelay = 140,
  className = "",
}: SpotlightImageMaskProps)
```

Экспорты: `SpotlightImageMask`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | React, useEffect, useRef, useState | 18.3.1 |
| `framer-motion` | motion | нет прямой декларации / проверить package.json |

CSS-переменные, непосредственно использованные здесь: `--mito-hairline`, `--mito-black`, `--mito-gold-soft`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
absolute left-1/2 top-0 block h-full w-auto max-w-none -translate-x-1/2
absolute inset-0 flex items-center justify-center animate-pulse bg-[var(--mito-black)]
h-2 w-2 rounded-full bg-[var(--mito-gold-soft)]
```

## v2 — адаптивные кадры ProductSpotlight

Новая версия: v2/Component.tsx; публичные Component и SpotlightImageMask сохранены.
v1 и default v1 не изменены. Выбор v2 — через общий селект версий. Положение
существующего блока Home сохранено, новые секции/хотспоты/карточки не добавлялись.

Контракт v1 → v2: imgTopSrc/imgBottomSrc обязательны, radius=120,
followDelay=140 и className="" сохранены. Добавлен optional mobileSources:
{ imgTopSrc:string; imgBottomSrc:string }. До 768px по умолчанию берётся согласованная
пара hero-mobile-base.png/hero-mobile-glow.png из ProductSpotlight. На 768px и выше
используются исходные desktop props. Для другой серии фотографий передавать свою
mobileSources целиком: пара должна изображать одну сцену с совпадающей геометрией.
Смена matchMedia обновляет оба слоя вместе и размонтирует загрузчики старой пары.

Секция занимает 100svh и ширину контейнера. Изображения рисуются по принципу cover
с центрированием по обеим осям. Единый destination rectangle рассчитан по пропорции
верхней картинки; нижняя использует тот же прямоугольник, поэтому слегка разные
размеры PNG не вызывают смещения подсветки. ResizeObserver и window.resize обновляют
canvas по реальной геометрии контейнера, DPR ограничен 2. CSS namespace
SpotlightImageMask-v2 не меняет стили v1. RTL не зеркалит фотографию.

Canvas + offscreen buffer сохранены; нет toDataURL и React state на каждом кадре.
Буфер меняет размер только при resize. RAF запрашивается при загрузке, resize,
pointermove/down/leave и до завершения сглаживания. В покое постоянного цикла нет.
Pointer events поддерживают мышь, перо и touch; на coarse pointer свет изначально
располагается в центре верхней части кадра. Radius ограничен 40% ширины на телефоне.
Reduced motion показывает подсвеченный кадр целиком без постоянной анимации.
При ошибке загрузки/недоступном canvas остаётся обычное декоративное img.
Listeners, загрузчики, RAF и observer очищаются при unmount и смене пары.

Редактируемых текстов и словарных ключей нет; Component.dict.ts пустой.
Медиа остаются props, их соответствие — v2/content-migration.json.
Preview `/`, props из текущего Home — preview-fixtures.json (v1/v2,
390/767/768/1440). Свой className и остальные исходные props совместимы.

Проверки: 68 тестов в 5 файлах прошли, включая смену matched frame pair,
пользовательскую mobile pair, согласование cover-геометрии, resize,
ошибку загрузки, очистку, reduced motion, переключение v1 → v2 → v1 и EN/RU/HE.
npm run build прошёл (предупреждение о размере общего bundle).
Отдельный typecheck и визуальная проверка в браузере не выполнены;
canvas в тестах замокан, реальные пиксели и touch требуют browser QA.

### Нижнее затемнение v2 на мобильном

До 768px поверх canvas и fallback добавлен CSS ::after с тем же градиентом,
который обрамляет ProductSpotlight в Hero: linear-gradient(to top,
var(--mito-black) 1%, transparent 26%). Слой внутри секции, не занимает места,
pointer-events:none; на desktop отсутствует. Новых props/текстов нет.
9 тестов семьи прошли; визуальная проверка в браузере не выполнена.
