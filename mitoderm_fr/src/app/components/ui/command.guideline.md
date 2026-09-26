# UI/command: индивидуальная инструкция

Аудит: 2026-09-16. Поиск и выбор команды на cmdk.
Общие требования: [GUIDELINES.md](../GUIDELINES.md).
Редактор: [EDITING_CONTRACT.md](../EDITING_CONTRACT.md).
Семейство UI: [GUIDELINES.md](./GUIDELINES.md).

## Как работает и что сохранять

CommandDialog использует Dialog, title/description defaults, Input/List/Empty/Group/Item и Shortcut. Сохранить value/onValueChange/filter/onSelect семантику cmdk.

Этот модуль сейчас не подключён к createVersionedComponent: публичный импорт
`@components/ui/command` ведёт прямо в файл. Инструкция не обещает автоматическую
смену UI-версий. При изменении существующего модуля сохранить весь список экспортов
и сигнатуры ниже. При введении версий создать отдельный стабильный фасад и обновить
все потребители; compound-компоненты одной библиотеки переключать согласованно.

Не добавлять обязательные props без миграции. Для нового обязательного поля выбрать
общий контракт либо адаптер, сохранить controlled/uncontrolled поведение, onChange/
onSelect callbacks и native/Radix props. Передачу ref проверить отдельно в React18:
тип ComponentProps не доказывает runtime forwarding. Не вставлять общий селект
версий внутрь Slot, trigger, таблицы или inline-композиции.

## Блоки контента и режим редактора

Labels команд отдельно от command id/value; search input пользователя не сохраняется как copy. Toolbar не должен запускать команду.

Регистрацией source/instanceId/blockId управляет владелец содержимого. Примитив не
должен самостоятельно сканировать children и превращать все строки в поля CMS.
Текст сохраняет layout/семантику, выделение реализуется общим overlay или отдельным
visual слоем. Rich HTML и пользовательские значения формы не смешивать с label copy.

## Проверки и особые состояния

поиск/empty, keyboard arrows/Enter, disabled items, dialog focus, локализация встроенных англоязычных defaults.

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

### Фактический API: [command.tsx](command.tsx)

```ts
function Command({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive>)

function CommandDialog({
  title = "Command Palette",
  description = "Search for a command to run...",
  children,
  ...props
}: React.ComponentProps<typeof Dialog> & {
  title?: string;
  description?: string;
})

function CommandInput({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>)

function CommandList({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.List>)

function CommandEmpty({
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>)

function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>)

function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Separator>)

function CommandItem({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Item>)

function CommandShortcut({
  className,
  ...props
}: React.ComponentProps<"span">)
```

Экспорты: `Command`, `CommandDialog`, `CommandInput`, `CommandList`, `CommandEmpty`, `CommandGroup`, `CommandItem`, `CommandShortcut`, `CommandSeparator`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | React | 18.3.1 |
| `cmdk` | CommandPrimitive | 1.1.1 |
| `lucide-react` | SearchIcon | 0.487.0 |
| `@components/ui/utils` | cn | внутренний модуль |
| `@components/ui/dialog` | Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: нет; возможны наследуемые токены/utility classes.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
sr-only
overflow-hidden p-0
[&_[cmdk-group-heading]]:text-muted-foreground **:data-[slot=command-input-wrapper]:h-12 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group]]:px-2 [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5
flex h-9 items-center gap-2 border-b px-3
size-4 shrink-0 opacity-50
py-6 text-center text-sm
```
