# WhyMitoderm: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Три аргумента бренда в нумерованных карточках.

Нет props. reasons содержит фиксированные01/02/03 и why.N.title/body. why.index отдельный section index. Max1300px, grid1 → sm2 → lg3, карточки p9 rounded3xl, heading clamp(2.2rem,5vw,3.6rem).

## Публичная точка входа и совместимость

Публичный импорт: `@components/WhyMitoderm`. Реестр: [index.ts](./index.ts).
Идентификатор: `WHY_MITODERM_COMPONENT_ID` = `WhyMitoderm`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

why.kicker/title и reason/<n>/title/body; индекс секции/номер карточки отдельный controlled schema field при необходимости, не свободный текст без правил.

Буквальные ключи, найденные в реализации: `why.1.body`, `why.1.title`, `why.2.body`, `why.2.title`, `why.3.body`, `why.3.title`, `why.index`, `why.kicker`, `why.title`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Не выводить номер из позиции после произвольной сортировки без migration blockId. Проверить пустые/длинные тексты, 1/2/3 колонки и карточку3 на sm, heading hierarchy и фон/контраст.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [WhyMitoderm.test.tsx](v1/WhyMitoderm.test.tsx): WhyMitoderm: all dictionary keys update EN → RU → HE → EN

```sh
npm test -- src/app/components/WhyMitoderm/v1/WhyMitoderm.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [WhyMitoderm.tsx](v1/WhyMitoderm.tsx)

```ts
function WhyMitoderm()
```

Экспорты: `WhyMitoderm`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `motion/react` | motion | motion 12.23.24 |
| `@i18n/i18n` | useLang | внутренний модуль |
| `./WhyMitoderm.dict` | WhyMitodermKey | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-black`, `--mito-gold`, `--font-body`, `--mito-gold-edge`, `--mito-text-quiet`, `--mito-cream`, `--font-display`, `--mito-charcoal`, `--mito-hairline-faint`, `--mito-text-faint`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
scroll-mt-[76px] px-6 py-20 lg:px-10 lg:py-28
mx-auto max-w-[1300px]
flex items-center gap-5
text-[0.78rem] tracking-[0.12em]
h-px w-10
text-[0.72rem] uppercase tracking-[0.26em]
mt-8 text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.05]
mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3
rounded-3xl p-9
block text-[1.9rem] leading-none
mt-6 text-[1.3rem]
mt-4 text-[0.95rem] leading-relaxed
```
