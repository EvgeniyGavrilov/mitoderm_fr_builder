# ProductShowcase: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Каталог по линейкам, фильтр, карточки продуктов и coming-soon секции.

ProductShowcase требует products:Product[]. Экспортирует также LineHeader({line:ProductLine}) и LineFootnote({line:ProductLine}); все используют один id ProductShowcase. filter=all|LineId. На mobile snap-row 86% ширины карточки, с sm grid1fr/auto/1fr; max1300px. Есть отдельные ветки comingSoon и line layout.

## Публичная точка входа и совместимость

Публичный импорт: `@components/ProductShowcase`. Реестр: [index.ts](./index.ts).
Идентификатор: `PRODUCT_SHOWCASE_COMPONENT_ID` = `ProductShowcase`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

line/<id>/name,slogan,journey,footnote и product/<id>/subtitle/...; семантические ID одинаковы в mobile/desktop. HyphenText — одна исходная строка. Различать occurrence и content identity.

Буквальные ключи, найденные в реализации: `catalog.all`, `catalog.comingsoon`, `catalog.cs.body`, `catalog.cs.dev`, `catalog.notify`, `showcase.kicker`, `showcase.learnmore`, `showcase.line`, `showcase.swipe`, `showcase.title`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Новая версия должна экспортировать все три функции. Проверить все линии, all/filter, пустой products, comingSoon, grouping, product routes и translation templates. Не подсвечивать оба responsive дубликата; mobile scroll контейнер обрезает тень — нужен portal.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [LineFootnote.test.tsx](v1/LineFootnote.test.tsx) — см. параметризованные сценарии исходника
- [LineHeader.test.tsx](v1/LineHeader.test.tsx) — см. параметризованные сценарии исходника
- [ProductShowcase.test.tsx](v1/ProductShowcase.test.tsx): ProductShowcase: translates every dictionary key and every displayed product/line field; ProductShowcase: preserves the chosen line while its filter label changes

```sh
npm test -- src/app/components/ProductShowcase/v1/LineFootnote.test.tsx
npm test -- src/app/components/ProductShowcase/v1/LineHeader.test.tsx
npm test -- src/app/components/ProductShowcase/v1/ProductShowcase.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [ProductShowcase.tsx](v1/ProductShowcase.tsx)

```ts
function LineHeader({ line }: { line: ProductLine })

function LineFootnote({ line }: { line: ProductLine })

function ProductShowcase({ products }: { products: Product[] })
```

Экспорты: `LineHeader`, `LineFootnote`, `ProductShowcase`.

Внутренние функции для проверки при изменении: `ProductName`, `ProductPanel`, `JourneyAxis`, `LineSection`, `ComingSoonLine`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | useMemo, useState | 18.3.1 |
| `motion/react` | motion | motion 12.23.24 |
| `react-router` | Link | 7.13.0 |
| `lucide-react` | Sparkles | 0.487.0 |
| `@data/products` | LineId, Product, ProductLine | внутренний модуль |
| `@data/products` | productLines | внутренний модуль |
| `@i18n/i18n` | useLang | внутренний модуль |
| `@components/HyphenText` | HyphenText | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-cream`, `--font-display`, `--mito-gold`, `--mito-gold-soft`, `--mito-text-body`, `--font-body`, `--mito-gold-wash`, `--mito-halo`, `--mito-gold-faint`, `--mito-hairline`, `--mito-text-faint`, `--mito-floor`, `--mito-charcoal`, `--mito-hairline-faint`, `--mito-black`, `--mito-hairline-cream`, `--mito-on-gold`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
text-[clamp(1.4rem,2vw,1.85rem)] uppercase leading-[1.1] tracking-[0.08em]
h-full
focus-ring group flex h-full flex-col text-start
mt-4 block h-px w-12
mt-4 text-[0.95rem]
mt-5 flex flex-col gap-2
text-[0.88rem] leading-snug
mt-5 flex flex-wrap gap-2
rounded-full px-3 py-1 text-[0.68rem] uppercase tracking-[0.16em]
pointer-events-none absolute inset-0 m-auto h-[55%] w-[70%] rounded-full blur-[70px]
relative z-10 h-full w-full object-contain drop-shadow-2xl transition-transform duration-500 group-hover:scale-[1.04]
relative z-10 mb-10 text-[0.7rem] uppercase tracking-[0.28em]
mt-5 inline-flex items-center gap-2 text-[0.72rem] uppercase tracking-[0.22em] transition-opacity group-hover:opacity-70
transition-transform group-hover:translate-x-1
mx-auto h-full w-px
relative flex h-full flex-col items-center justify-center gap-10 py-10
absolute inset-y-0 left-1/2 w-px -translate-x-1/2
relative z-10 flex flex-col items-center gap-3
h-1.5 w-1.5 rotate-45
max-w-[7rem] text-center text-[0.62rem] uppercase leading-relaxed tracking-[0.24em]
relative z-10 text-[0.9rem]
relative flex flex-col items-center text-center
text-[clamp(1.8rem,4vw,3.1rem)] uppercase leading-[1.05] tracking-[0.14em]
mt-3 text-[0.7rem] uppercase tracking-[0.42em]
mt-6 text-[clamp(1rem,1.6vw,1.25rem)]
mt-5 max-w-2xl text-[0.94rem] leading-relaxed
mt-16 text-center text-[0.66rem] uppercase tracking-[0.42em]
relative scroll-mt-[76px] overflow-hidden px-6 py-20 lg:px-10 lg:py-28
pointer-events-none absolute left-1/2 top-0 h-[420px] w-[900px] max-w-full -translate-x-1/2 rounded-full blur-[130px]
pointer-events-none absolute inset-x-0 bottom-0 h-40
relative mx-auto max-w-[1300px]
hide-scrollbar -mx-6 mt-14 flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto px-6 pb-2 sm:hidden
w-[86%] shrink-0 snap-center rounded-3xl p-6
mt-16 hidden items-stretch gap-10 sm:grid sm:grid-cols-[1fr_auto_1fr] lg:gap-16
mt-5 text-center text-[0.68rem] uppercase tracking-[0.28em] sm:hidden
relative mx-auto flex max-w-[820px] flex-col items-center text-center
mt-10
mt-4 text-[1.15rem]
mt-3 max-w-xl text-[0.94rem] leading-relaxed
btn-outline-gold focus-ring mt-8 inline-flex items-center rounded-full px-6 py-2.5 text-[0.74rem] uppercase tracking-[0.2em] transition-transform hover:scale-[1.03]
scroll-mt-[76px]
mx-auto max-w-[1300px] px-6 pt-20 lg:px-10 lg:pt-28
mx-auto mb-10 max-w-[760px] text-center
text-[0.7rem] uppercase tracking-[0.42em]
mt-4
flex flex-wrap justify-center gap-2
focus-ring rounded-full px-5 py-2 text-[0.74rem] uppercase tracking-[0.16em] transition-all
```
