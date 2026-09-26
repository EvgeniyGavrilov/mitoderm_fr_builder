# ProductCategories: индивидуальная инструкция

Аудит исходников: 2026-09-16. Факты ниже относятся к существующим версиям; требования
редактора — проектируемая интеграция, пока не реализованная. Прочитать
[общие требования](../GUIDELINES.md) и [контракт редактора](../EDITING_CONTRACT.md).

## Назначение и рабочая модель

Категории каталога с раскрываемыми карточками и ссылками на продукты.

Нет props. Category содержит line:LineId, title/line2/sub dict keys и shots:product ids. open:LineId|null допускает одну раскрытую карточку. Есть splitByUse для professional/home, AnimatePresence для содержимого. Grid1 → lg2; миниатюры grid2.

## Публичная точка входа и совместимость

Публичный импорт: `@components/ProductCategories`. Реестр: [index.ts](./index.ts).
Идентификатор: `PRODUCT_CATEGORIES_COMPONENT_ID` = `ProductCategories`.
Версии: v1.

Изменяя текущую версию, сохранять props и поведение вызывающего кода. Для новой
версии создать vN, сохранить имена экспортов, зарегистрировать реализацию и словарь
в index.ts. Новые обязательные props требуют обновления публичного типа и всех
потребителей либо адаптера. Фабрику вызывать на уровне модуля. Не копировать
VersionControl в реализацию. Проверить прямой рендер и импорт через index.ts.

## Текст, источники и будущая выборка блоков

category/<line>/title,line2,sub; product/<id>/name/subtitle и labels use.*. Открытый набор определяется стабильным line id; скрытые DOM occurrences не подсвечивать.

Буквальные ключи, найденные в реализации: `cats.1.sub`, `cats.1.title`, `cats.2.line2`, `cats.2.sub`, `cats.2.title`, `cats.3.line2`, `cats.3.sub`, `cats.3.title`, `cats.4.sub`, `cats.4.title`, `cats.close`, `cats.explore`, `cats.intro`, `cats.kicker`, `cats.open`, `cats.title`, `use.home`, `use.professional`.
Динамические ключи и поля данных не покрываются одним этим списком; см. рабочую модель.

Стабильный manifest должен хранить componentId + instanceId + semantic blockId,
источник поля и locale отдельно. Версия/индекс массива/текущий перевод не входят в
identity. Сохранить ноду в потоке, поднять её визуально или нарисовать portal overlay.
Не превращать все тексты в position:absolute. Значения input и вычисляемые числа
не становятся контентом автоматически. Подробнее — общий EDITING_CONTRACT.

## Риски, ограничения и сценарии проверки

Не превращать вложенные Link в потомков button: сохранить разделение trigger/content. shots должен ссылаться на существующие продукты. Проверить open/close, переключение карточек, пустые use группы, отсутствующий продукт, line anchor, touch и full text при truncate.

Дополнительно проверить edit/view toggle, keyboard selection, reduced motion,
320/390/768/1024/1440px, длинные RU/HE строки, font fallback, сохранение draft при
смене версии, корректные labels/href и очистку listeners после unmount. Это критерии
приёмки новой версии, а не утверждение, что текущая реализация уже их прошла.

## Имеющиеся тесты и порядок запуска

- [ProductCategories.test.tsx](v1/ProductCategories.test.tsx): ProductCategories: translates all collapsed headings and open-button labels

```sh
npm test -- src/app/components/ProductCategories/v1/ProductCategories.test.tsx
npm test -- src/app/i18n/dictionary.test.ts src/test/translationCoverage.test.ts
npm run build
```

Тесты переводов в jsdom не являются screenshot/layout/animation проверками.
Перед PR отдельно проверить браузерный preview со всеми используемыми props.

## Технический паспорт версий

### Фактический API: [ProductCategories.tsx](v1/ProductCategories.tsx)

```ts
type Category = {
  /** The line section this card scrolls to. */
  line: LineId;
  title: ProductCategoriesKey;
  /** Second title line, where the name runs over two rows. */
  line2?: ProductCategoriesKey;
  sub: ProductCategoriesKey;
  /** Product ids shown in the card, in display order. */
  shots: string[];
};
```

```ts
function ProductCategories()
```

Экспорты: `ProductCategories`.

Внутренние функции для проверки при изменении: `CategoryCard`, `UseGroup`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | useState | 18.3.1 |
| `react-router` | Link | 7.13.0 |
| `motion/react` | motion, AnimatePresence | motion 12.23.24 |
| `lucide-react` | ArrowRight, ChevronDown | 0.487.0 |
| `@data/products` | products, splitByUse, LineId, Product | внутренний модуль |
| `@i18n/i18n` | useLang | внутренний модуль |
| `./ProductCategories.dict` | ProductCategoriesKey | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--mito-ink`, `--mito-gold`, `--font-body`, `--mito-gold-edge`, `--mito-cream`, `--font-display`, `--mito-text-low`, `--mito-charcoal`, `--mito-gold-rim`, `--mito-hairline-faint`, `--mito-gold-sheet`, `--mito-gold-soft`, `--mito-glow-soft`, `--mito-text-quiet`, `--mito-text-faint`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
scroll-mt-[76px] px-6 py-20 lg:px-10 lg:py-28
mx-auto max-w-[1300px]
flex items-center gap-4
text-[0.7rem] uppercase tracking-[0.28em]
h-px w-10
mt-6 max-w-2xl text-[clamp(2.1rem,4.6vw,3.3rem)] leading-[1.08]
mt-5 max-w-xl text-[1.02rem] leading-relaxed
mt-14 grid grid-cols-1 items-start gap-6 lg:grid-cols-2
group relative flex flex-col overflow-hidden rounded-3xl
pointer-events-none absolute inset-x-0 bottom-0 h-2/3 opacity-70 transition-opacity duration-700 group-hover:opacity-100
focus-ring relative flex flex-col p-8 text-start lg:p-10
flex items-start justify-between gap-4
text-[clamp(1.6rem,2.8vw,2.15rem)] leading-[1.12]
mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-500
mt-5 block h-px w-10
mt-5 max-w-md text-[0.95rem] leading-relaxed
mt-10 grid grid-cols-2 gap-x-5 gap-y-6
flex items-end justify-center
h-full w-full object-contain object-bottom transition-transform duration-500 group-hover:-translate-y-1
relative overflow-hidden
px-8 pb-8 lg:px-10 lg:pb-10
mb-6 block h-px w-full
focus-ring mt-8 inline-flex items-center gap-2 text-[0.74rem] uppercase tracking-[0.2em]
text-[0.66rem] uppercase tracking-[0.24em]
mt-2 mb-4 block h-px w-8
flex flex-col gap-3
focus-ring group/row flex items-center gap-4 rounded-2xl p-3 transition-colors
flex h-14 w-14 shrink-0 items-center justify-center rounded-xl p-1.5
h-full w-full object-contain
min-w-0 flex-1
block truncate text-[0.98rem]
block truncate text-[0.8rem]
shrink-0 transition-transform group-hover/row:translate-x-1
```
