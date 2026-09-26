# UI/select: индивидуальная инструкция

Аудит: 2026-09-16. Выбор значения через Radix popup.
Общие требования: [GUIDELINES.md](../GUIDELINES.md).
Редактор: [EDITING_CONTRACT.md](../EDITING_CONTRACT.md).
Семейство UI: [GUIDELINES.md](./GUIDELINES.md).

## Как работает и что сохранять

Root/Group/Value; Trigger size sm/default; Content/Item/Label/Separator и Scroll buttons. Сохранить value/onValueChange, ItemText, placeholder, disabled.

Этот модуль сейчас не подключён к createVersionedComponent: публичный импорт
`@components/ui/select` ведёт прямо в файл. Инструкция не обещает автоматическую
смену UI-версий. При изменении существующего модуля сохранить весь список экспортов
и сигнатуры ниже. При введении версий создать отдельный стабильный фасад и обновить
все потребители; compound-компоненты одной библиотеки переключать согласованно.

Не добавлять обязательные props без миграции. Для нового обязательного поля выбрать
общий контракт либо адаптер, сохранить controlled/uncontrolled поведение, onChange/
onSelect callbacks и native/Radix props. Передачу ref проверить отдельно в React18:
тип ComponentProps не доказывает runtime forwarding. Не вставлять общий селект
версий внутрь Slot, trigger, таблицы или inline-композиции.

## Блоки контента и режим редактора

Option label редактируется отдельно от value; не регистрировать selected display и portal item как два источника. Void/native ограничения не переносить на Radix без изучения DOM.

Регистрацией source/instanceId/blockId управляет владелец содержимого. Примитив не
должен самостоятельно сканировать children и превращать все строки в поля CMS.
Текст сохраняет layout/семантику, выделение реализуется общим overlay или отдельным
visual слоем. Rich HTML и пользовательские значения формы не смешивать с label copy.

## Проверки и особые состояния

keyboard/typeahead, portal, selected state, long options, popup viewport, RTL, placeholder.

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

### Фактический API: [select.tsx](select.tsx)

```ts
function Select({
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Root>)

function SelectGroup({
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Group>)

function SelectValue({
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Value>)

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
  size?: "sm" | "default";
})

function SelectContent({
  className,
  children,
  position = "popper",
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content>)

function SelectLabel({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Label>)

function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>)

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Separator>)

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>)

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>)
```

Экспорты: `Select`, `SelectContent`, `SelectGroup`, `SelectItem`, `SelectLabel`, `SelectScrollDownButton`, `SelectScrollUpButton`, `SelectSeparator`, `SelectTrigger`, `SelectValue`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | React | 18.3.1 |
| `@radix-ui/react-select` | SelectPrimitive | 2.1.6 |
| `lucide-react` | CheckIcon, ChevronDownIcon, ChevronUpIcon | 0.487.0 |
| `@components/ui/utils` | cn | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--radix-select-trigger-height`, `--radix-select-trigger-width`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
size-4 opacity-50
absolute right-2 flex size-3.5 items-center justify-center
size-4
```
