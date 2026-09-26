# Intro: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Текстовое вступление после визуального Hero и переход к коллекции.

Нет props. hero.badge, два title-фрагмента, hero.desc и hero.cta1; useLang, Link, Motion. Контейнер 900px; heading clamp(2.4rem,5.4vw,4.4rem), описание max620px. sm меняет направление CTA-группы.

## Публичная точка входа и совместимость

Публичный импорт: `@components/Intro`. Реестр: [index.ts](./index.ts).
Идентификатор: `INTRO_COMPONENT_ID` = `Intro`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

title1/title2 имеют разные источники, но могут представлять единый составной heading; manifest должен описать поля без лишнего div внутри h1/h2. CTA label отдельно от href. Glow — декоративный, pointer-events:none.

Буквальные ключи, найденные в реализации: `hero.badge`, `hero.cta1`, `hero.desc`, `hero.title1`, `hero.title2`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Ключи hero.* используются также другими компонентами: менять текст глобально осознанно. Проверить длинный заголовок и переносы, ссылку коллекции, contrast и отсутствие clip при подъёме текста в overflow-hidden секции.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [Intro.test.tsx](v1/Intro.test.tsx): Intro: all dictionary keys update EN → RU → HE → EN

```sh
npm test -- src/app/components/Intro/v1/Intro.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [Intro.tsx](v1/Intro.tsx)

```ts
function Intro()
```

Экспорты: `Intro`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `motion/react` | motion | motion 12.23.24 |
| `react-router` | Link | 7.13.0 |
| `@i18n/i18n` | useLang | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-black`, `--mito-halo`, `--mito-hairline`, `--mito-gold`, `--mito-gold-soft`, `--font-body`, `--mito-cream`, `--mito-gold-deep`, `--mito-text-muted`, `--mito-on-gold`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
relative overflow-hidden py-24 lg:py-32
pointer-events-none absolute left-1/2 top-0 h-[420px] w-[820px] max-w-full -translate-x-1/2 rounded-full blur-[120px]
relative mx-auto flex max-w-[900px] flex-col items-center px-6 text-center lg:px-10
inline-flex items-center gap-3 rounded-full px-4 py-1.5
h-1.5 w-1.5 rounded-full
text-[0.68rem] uppercase tracking-[0.26em]
mt-8 text-[clamp(2.4rem,5.4vw,4.4rem)] leading-[1.02]
mt-7 max-w-[620px] text-[1rem] leading-relaxed
mt-10 flex flex-col items-center gap-5 sm:flex-row sm:justify-center
focus-ring inline-flex items-center rounded-full px-8 py-3.5 text-[0.8rem] uppercase tracking-[0.2em] transition-transform hover:scale-[1.03]
```
