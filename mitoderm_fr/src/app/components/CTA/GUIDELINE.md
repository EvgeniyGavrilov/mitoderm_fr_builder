# CTA: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Форма обращения для профессионального партнёрства.

Нет props. email и sent — локальный state. submit вызывает preventDefault и при непустом email показывает благодарность; HTTP-запроса и реального сохранения заявки нет. Native input type=email required задаёт базовую валидацию. Контейнер 760px, форма max-w-md, mobile column → sm row.

## Публичная точка входа и совместимость

Публичный импорт: `@components/CTA`. Реестр: [index.ts](./index.ts).
Идентификатор: `CTA_COMPONENT_ID` = `CTA`.
Версии: v1, v2.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

cta.kicker/title/desc/button/thanks — отдельные blockId; placeholder — поле инспектора input. Ввод email посетителя не является контентом сайта. Редактору нужен preview fixture sent=true без реальной отправки.

Буквальные ключи, найденные в реализации: `cta.button`, `cta.desc`, `cta.kicker`, `cta.placeholder`, `cta.thanks`, `cta.title`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Смена версии сбрасывает email/sent. Добавляя backend, определить loading/error/success, повторную отправку и controlled контракт; не считать текущий sent подтверждением сервера. Проверить пустой/ошибочный email, благодарность на EN/RU/HE и кнопку при длинной подписи.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [CTA.test.tsx](v1/CTA.test.tsx): CTA: translates all copy, placeholder and submit button without clearing input; CTA: translates the success state and keeps the form submitted

```sh
npm test -- src/app/components/CTA/v1/CTA.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [CTA.tsx](v1/CTA.tsx)

```ts
function CTA()
```

Экспорты: `CTA`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | useState | 18.3.1 |
| `motion/react` | motion | motion 12.23.24 |
| `@i18n/i18n` | useLang | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-gold-sheet`, `--mito-halo-strong`, `--mito-gold-soft`, `--mito-cream`, `--mito-text-mid`, `--font-body`, `--mito-cream-wash`, `--mito-gold-edge`, `--mito-gold`, `--mito-on-gold`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
scroll-mt-[76px] relative overflow-hidden py-28 lg:py-40
pointer-events-none absolute -right-32 top-0 h-[420px] w-[420px] rounded-full blur-[120px]
relative mx-auto max-w-[760px] px-6 text-center lg:px-10
text-[0.74rem] uppercase tracking-[0.3em]
mt-6 text-[clamp(2.2rem,5vw,3.8rem)] leading-[1.08]
mx-auto mt-6 max-w-md text-[1.05rem] leading-relaxed
mt-10 text-[1.05rem]
mx-auto mt-10 flex max-w-md flex-col gap-3 sm:flex-row
focus-ring flex-1 rounded-full px-6 py-3.5 outline-none
focus-ring rounded-full px-8 py-3.5 text-[0.8rem] uppercase tracking-[0.2em] transition-transform hover:scale-[1.03]
```

## CTA v2 (2026-09-26)

[Реализация](v2/CTA.tsx), [CSS](v2/CTA.css), [словарь](v2/CTA.dict.ts),
[тесты](v2/CTA.test.tsx), [fixtures](v2/CTA.fixtures.ts), [migration](v2/MIGRATION.md).

Версия для сочетания с Footer v4: фон black → ink, золотое свечение, тонкие орбиты
и кремовый текст. Контейнер 1300px совпадает с футером. До 1024px одна колонка,
с 1024px текст и форма располагаются рядом. Поле и кнопка высотой минимум 58px,
у поля есть связанный label и autocomplete=email. В HE введённый email идёт LTR.
Успех объявляется через role=status, текст доступен сразу, без entrance-анимации.

На нижнем крае нет рамки, margin, скругления и тени. Золотая сфера диаметром
min(850px, 140vw) стоит bottom=280px−diameter; орбиты 680px — bottom=-470px.
Эти координаты продолжают верхнюю декорацию Footer v4 через границу секций.
Единственная разделительная линия принадлежит существующему Footer.
CSS ограничен `.mito-cta-v2*`, Footer не импортируется и не изменяется.
Анимации совпадают по темпу с Footer, но живут независимо: при позднем переключении
версии или фокусе фазы свечения могут различаться. Полной синхронизации через DOM нет.

Декорация aria-hidden и pointer-events:none, обрезается отдельно от контента.
Reduced motion отключает анимации; focus-within приостанавливает фон CTA.
Новых listeners/observers/timers и зависимостей нет.

API без props, ID contact, ключи и переводы EN/RU/HE сохранены из v1.
Состояния email/sent локальные; переключение версии их сбрасывает.
Подтверждение остаётся локальным: отправки заявки на сервер нет, как и в v1.
Default-конфигурация не меняется. Preview: dev:versions → CTA v2 + Footer v4.
