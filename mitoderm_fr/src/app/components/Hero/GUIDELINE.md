# Hero: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Полноэкранная декоративная входная сцена с ProductSpotlight.

Нет props и собственного словаря. Relative контейнер min-height 100svh, flex-column justify-end, overflow-hidden обеспечивает геометрию absolute дочерней сцены. Motion анимирует стрелку; главный интерактив находится в ProductSpotlight.

## Публичная точка входа и совместимость

Публичный импорт: `@components/Hero`. Реестр: [index.ts](./index.ts).
Идентификатор: `HERO_COMPONENT_ID` = `Hero`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

Собственного содержательного текста почти нет: не регистрировать стрелку/градиент как text block. Делегировать текстовые bindings NamingChip дочернему ProductSpotlight.

Буквальные ключи, найденные в реализации: нет; текст приходит из props, данных или динамически вычисляемых ключей.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Не заменять relative контейнер Fragment и не выносить absolute сцену из него. Preserve hero navigation/anchor из исходника. Проверить маленькую высоту, mobile browser chrome, viewport/safe area, отсутствие картинки; редакторные controls не должны участвовать в расчёте высоты сцены.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [Hero.test.tsx](v1/Hero.test.tsx): Hero: passes language changes to the product image

```sh
npm test -- src/app/components/Hero/v1/Hero.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [Hero.tsx](v1/Hero.tsx)

```ts
function Hero()
```

Экспорты: `Hero`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `motion/react` | motion | motion 12.23.24 |
| `lucide-react` | ArrowDown | 0.487.0 |
| `@components/ProductSpotlight` | ProductSpotlight | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-black`, `--mito-gold-soft`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
relative flex min-h-[100svh] flex-col justify-end overflow-hidden
pointer-events-none absolute inset-0
pointer-events-none relative z-10 flex justify-center pb-8
```
