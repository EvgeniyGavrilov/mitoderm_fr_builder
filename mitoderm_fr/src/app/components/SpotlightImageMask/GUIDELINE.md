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
