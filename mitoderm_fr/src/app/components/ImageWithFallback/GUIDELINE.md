# ImageWithFallback: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

ImageWithFallback — img с визуальной заглушкой при ошибке.

Принимает React.ImgHTMLAttributes<HTMLImageElement>. didError переводит img в div с SVG-заглушкой; src/alt/style/className отделены от rest. Основной onError заменён внутренним handleError.

## Публичная точка входа и совместимость

Публичный импорт: `@components/ImageWithFallback`. Реестр: [index.ts](./index.ts).
Идентификатор: `IMAGE_WITH_FALLBACK_COMPONENT_ID` = `ImageWithFallback`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

alt — не текстовая overlay-нода; регистрировать медиа-якорь и поле alt. При смене DOM img→div необходимо перепривязать ref регистрации.

Буквальные ключи, найденные в реализации: нет; текст приходит из props, данных или динамически вычисляемых ключей.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

didError не сбрасывается при смене src, пользовательский onError в успешной ветке не вызывается внутренним handler. Error alt фиксирован английским. Проверить replacement src после ошибки, сохранение class/style/loading, отсутствие бесконечной ошибки и оригинальную accessible семантику.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [ImageWithFallback.test.tsx](v1/ImageWithFallback.test.tsx): ImageWithFallback: forwards translated alt changes to the image

```sh
npm test -- src/app/components/ImageWithFallback/v1/ImageWithFallback.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [ImageWithFallback.tsx](v1/ImageWithFallback.tsx)

```ts
function ImageWithFallback(props: React.ImgHTMLAttributes<HTMLImageElement>)
```

Экспорты: `ImageWithFallback`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | React, useState | 18.3.1 |

CSS-переменные, непосредственно использованные здесь: нет; возможны наследуемые токены/utility classes.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
flex items-center justify-center w-full h-full
```
