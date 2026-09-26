# UI/table: индивидуальная инструкция

Аудит: 2026-09-16. Семантическая таблица с overflow-контейнером.
Общие требования: [GUIDELINES.md](../GUIDELINES.md).
Редактор: [EDITING_CONTRACT.md](../EDITING_CONTRACT.md).
Семейство UI: [GUIDELINES.md](./GUIDELINES.md).

## Как работает и что сохранять

Table сохраняет table, Header/Body/Footer/Row/Head/Cell/Caption — правильные теги. Не изменять colSpan/rowSpan/scope и передаваемые DOM props.

Этот модуль сейчас не подключён к createVersionedComponent: публичный импорт
`@components/ui/table` ведёт прямо в файл. Инструкция не обещает автоматическую
смену UI-версий. При изменении существующего модуля сохранить весь список экспортов
и сигнатуры ниже. При введении версий создать отдельный стабильный фасад и обновить
все потребители; compound-компоненты одной библиотеки переключать согласованно.

Не добавлять обязательные props без миграции. Для нового обязательного поля выбрать
общий контракт либо адаптер, сохранить controlled/uncontrolled поведение, onChange/
onSelect callbacks и native/Radix props. Передачу ref проверить отдельно в React18:
тип ComponentProps не доказывает runtime forwarding. Не вставлять общий селект
версий внутрь Slot, trigger, таблицы или inline-композиции.

## Блоки контента и режим редактора

Регистрация на th/td или содержимом; div между tr/td запрещён. Измерять ячейки при горизонтальном scroll; текстовая копия в overlay не второй доступный cell.

Регистрацией source/instanceId/blockId управляет владелец содержимого. Примитив не
должен самостоятельно сканировать children и превращать все строки в поля CMS.
Текст сохраняет layout/семантику, выделение реализуется общим overlay или отдельным
visual слоем. Rich HTML и пользовательские значения формы не смешивать с label copy.

## Проверки и особые состояния

узкий viewport, horizontal scroll, заголовки/scope, rowspan, длинные данные, keyboard links в cells.

Проверить 320/390/768/1024px и используемые breakpoint, длинные EN/RU/HE подписи,
keyboard/touch, focus-ring, disabled/error/open состояния. Для portal-контента
отдельно проверять overflow, focus scope, scroll и overlay редактора. Все className
и токены ниже — текущие факты, а не гарантия визуальной доступности.

Для этого UI-модуля sibling-тест сейчас не найден.
Общий translationCoverage исключает components/ui. При функциональном изменении
добавить тесты поведения и browser preview, затем `npm test` и `npm run build`.
Для типовой миграции нужен отдельный настроенный tsc, Vite build его не заменяет.

## Текущие прямые потребители

Прямых импортов по публичному alias в src не найдено. Это библиотечный модуль; отсутствие потребителя не равно проверенной работоспособности.

## Технический паспорт и точные сигнатуры

### Фактический API: [table.tsx](table.tsx)

```ts
function Table({ className, ...props }: React.ComponentProps<"table">)

function TableHeader({ className, ...props }: React.ComponentProps<"thead">)

function TableBody({ className, ...props }: React.ComponentProps<"tbody">)

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">)

function TableRow({ className, ...props }: React.ComponentProps<"tr">)

function TableHead({ className, ...props }: React.ComponentProps<"th">)

function TableCell({ className, ...props }: React.ComponentProps<"td">)

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">)
```

Экспорты: `Table`, `TableHeader`, `TableBody`, `TableFooter`, `TableHead`, `TableRow`, `TableCell`, `TableCaption`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | React | 18.3.1 |
| `@components/ui/utils` | cn | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: нет; возможны наследуемые токены/utility classes.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
relative w-full overflow-x-auto
```
