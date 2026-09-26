# Footer: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Навигация, продуктовые линейки, социальные ссылки и юридические страницы.

Нет props. getFooterDictionary выбирает v1/v2/v3/v4; общий FOOTER_COMPONENT_ID. Все версии получают productLines и исключают comingSoon. Год вычисляется. V1: logo 64px, py-20, desktop колонки 1.4fr/1fr/1fr/1fr. V2: logo 44px, py-10, золотая верхняя граница 4px, sm 2 и lg 4 колонки.

## Публичная точка входа и совместимость

Публичный импорт: `@components/Footer`. Реестр: [index.ts](./index.ts).
Идентификатор: `FOOTER_COMPONENT_ID` = `Footer`.
Версии: v1, v2, v3, v4.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

footer.tagline, heading каждой группы, labels ссылок; productLines/<id>/name принадлежат данным. Social label и href редактируются как отдельные поля инспектора. Вычисляемый год не текстовый draft. Footer v1/v2 используют одинаковые blockId и content source.

Буквальные ключи, найденные в реализации: `footer.accessibility`, `footer.company`, `footer.contact`, `footer.cookies`, `footer.explore`, `footer.lines`, `footer.philosophy`, `footer.privacy`, `footer.rights`, `footer.science`, `footer.tagline`, `footer.terms`, `nav.events`, `nav.journal`, `nav.partner`, `nav.specialists`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

VersionControl находится только в общей обёртке, не дублировать внутри версии. Части ссылок используют nav.* чужого словаря — явно показать scope изменения. Legal-row flex gap-6 не имеет flex-wrap: проверить длинные RU подписи на 320px. Сохранять все href, rel для external и семантику footer.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [Footer.test.tsx](v1/Footer.test.tsx): Footer: translates every heading, legal/explore/company link and product line
- [Footer.test.tsx](v2/Footer.test.tsx): Footer: translates every heading, legal/explore/company link and product line

```sh
npm test -- src/app/components/Footer/v1/Footer.test.tsx
npm test -- src/app/components/Footer/v2/Footer.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [Footer.tsx](v1/Footer.tsx)

```ts
type FooterLink = { key: FooterKey; to: string };
```

```ts
function Footer()
```

Экспорты: `Footer`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react-router` | Link | 7.13.0 |
| `@components/Logo` | Logo | внутренний модуль |
| `lucide-react` | Instagram, Linkedin, Facebook | 0.487.0 |
| `@i18n/i18n` | useLang | внутренний модуль |
| `./Footer.dict` | FooterKey | внутренний модуль |
| `@data/products` | productLines | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-black`, `--mito-text-quiet`, `--font-body`, `--mito-gold`, `--mito-hairline-cream`, `--mito-text-mid`, `--mito-hairline-soft`, `--mito-text-hush`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
mx-auto max-w-[1300px] px-6 py-20 lg:px-10
grid grid-cols-1 gap-12 lg:grid-cols-[1.4fr_1fr_1fr_1fr]
mt-6 max-w-xs text-[0.92rem] leading-relaxed
mt-6 flex gap-3
focus-ring flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:border-[var(--mito-gold)]
text-[0.72rem] uppercase tracking-[0.24em]
mt-5 space-y-3
footer-link focus-ring text-[0.92rem]
mt-16 flex flex-col items-center justify-between gap-4 pt-8 sm:flex-row
text-[0.8rem]
flex gap-6
footer-link focus-ring text-[0.8rem]
```

### Фактический API: [Footer.tsx](v2/Footer.tsx)

```ts
type FooterLink = { key: FooterKey; to: string };
```

```ts
function Footer()
```

Экспорты: `Footer`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react-router` | Link | 7.13.0 |
| `@components/Logo` | Logo | внутренний модуль |
| `lucide-react` | Instagram, Linkedin, Facebook | 0.487.0 |
| `@i18n/i18n` | useLang | внутренний модуль |
| `./Footer.dict` | FooterKey | внутренний модуль |
| `@data/products` | productLines | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-black`, `--mito-gold`, `--mito-text-quiet`, `--font-body`, `--mito-hairline-cream`, `--mito-text-mid`, `--mito-hairline-soft`, `--mito-text-hush`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
mx-auto max-w-[1300px] px-6 py-10 lg:px-10
grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4
mt-6 max-w-xs text-[0.92rem] leading-relaxed
mt-6 flex gap-3
focus-ring flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:border-[var(--mito-gold)]
text-[0.72rem] uppercase tracking-[0.24em]
mt-5 space-y-3
footer-link focus-ring text-[0.92rem]
mt-8 flex flex-col items-center justify-between gap-4 pt-8 sm:flex-row
text-[0.8rem]
flex gap-6
footer-link focus-ring text-[0.8rem]
```

## Footer v3 (2026-09-17)

[Реализация](v3/Footer.tsx), [словарь](v3/Footer.dict.ts), [тест](v3/Footer.test.tsx).
Светлая поверхность --mito-paper, текст --mito-ink, золотые акценты --mito-gold-deep.
Логотип 52px на тёмной подложке. Контейнер 1300px, px-6/lg:px-10, py-16/lg:py-24;
одна колонка до lg, затем 1.5fr + три одинаковые колонки. Юридические ссылки
переносятся через flex-wrap. Публичных props нет, ссылки и ключи сохранены.
Текст рендерится через EditableText; двойной клик выделяет конкретный блок, Escape/Enter снимают выделение. Общая обёртка создаёт локальный селект версии. Сохранение контента ещё не реализовано.

## Footer v4 (2026-09-22)

[Реализация](v4/Footer.tsx), [стили](v4/Footer.css), [словарь](v4/Footer.dict.ts),
[тесты](v4/Footer.test.tsx), [fixtures](v4/Footer.fixtures.ts),
[контракт и manifest миграции](v4/MIGRATION.md).

Тёмный фон, золотое и бирюзовое свечение, медленно вращающиеся орбиты.
Декорация изолирована и обрезается в отдельном aria-hidden слое, не перехватывает
клики и не обрезает фокус/выделение текста. CSS анимирует только transform;
prefers-reduced-motion отключает анимацию, focus-within ставит её на паузу.
JS effects, таймеров и новых зависимостей нет. Все CSS-селекторы ограничены v4.

Контейнер 1300px, одна колонка до 640px; с 640px бренд над тремя колонками;
с 1024px бренд и три группы стоят в один ряд. Логотип 64px, social hit-area 44px.
Юридические ссылки переносятся, направления используют логические CSS-свойства.
Публичный API без props сохранён. Новая версия доступна в общем селекторе;
при создании настройка default не менялась. Источники данных соответствуют v3.

2026-09-23: в существующей v4 отредактированы только HE-значения `footer.*`:
естественное описание бренда, названия групп и стандартные подписи юридических ссылок.
EN/RU, ключи, общие `nav.*`, названия продуктовых линеек и публичный API сохранены.
