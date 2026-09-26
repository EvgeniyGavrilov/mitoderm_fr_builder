# UI/sheet: индивидуальная инструкция

Аудит: 2026-09-16. Панель на Radix Dialog.
Общие требования: [GUIDELINES.md](../GUIDELINES.md).
Редактор: [EDITING_CONTRACT.md](../EDITING_CONTRACT.md).
Семейство UI: [GUIDELINES.md](./GUIDELINES.md).

## Как работает и что сохранять

Root/Trigger/Close и Content side=right по умолчанию; стороны top/right/bottom/left, portal/overlay, заголовок/описание.

Этот модуль сейчас не подключён к createVersionedComponent: публичный импорт
`@components/ui/sheet` ведёт прямо в файл. Инструкция не обещает автоматическую
смену UI-версий. При изменении существующего модуля сохранить весь список экспортов
и сигнатуры ниже. При введении версий создать отдельный стабильный фасад и обновить
все потребители; compound-компоненты одной библиотеки переключать согласованно.

Не добавлять обязательные props без миграции. Для нового обязательного поля выбрать
общий контракт либо адаптер, сохранить controlled/uncontrolled поведение, onChange/
onSelect callbacks и native/Radix props. Передачу ref проверить отдельно в React18:
тип ComponentProps не доказывает runtime forwarding. Не вставлять общий селект
версий внутрь Slot, trigger, таблицы или inline-композиции.

## Блоки контента и режим редактора

Уважаем focus trap; label/body редактируются внутри panel scope. В RTL side — физическая сторона, не автоматически end.

Регистрацией source/instanceId/blockId управляет владелец содержимого. Примитив не
должен самостоятельно сканировать children и превращать все строки в поля CMS.
Текст сохраняет layout/семантику, выделение реализуется общим overlay или отдельным
visual слоем. Rich HTML и пользовательские значения формы не смешивать с label copy.

## Проверки и особые состояния

все side, width на320px, Escape/outside, фокус/scroll, длинный текст.

Проверить 320/390/768/1024px и используемые breakpoint, длинные EN/RU/HE подписи,
keyboard/touch, focus-ring, disabled/error/open состояния. Для portal-контента
отдельно проверять overflow, focus scope, scroll и overlay редактора. Все className
и токены ниже — текущие факты, а не гарантия визуальной доступности.

Для этого UI-модуля sibling-тест сейчас не найден.
Общий translationCoverage исключает components/ui. При функциональном изменении
добавить тесты поведения и browser preview, затем `npm test` и `npm run build`.
Для типовой миграции нужен отдельный настроенный tsc, Vite build его не заменяет.

## Текущие прямые потребители

- [sidebar.tsx](sidebar.tsx)

## Технический паспорт и точные сигнатуры

### Фактический API: [sheet.tsx](sheet.tsx)

```ts
function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>)

function SheetTrigger({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Trigger>)

function SheetClose({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Close>)

function SheetContent({
  className,
  children,
  side = "right",
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  side?: "top" | "right" | "bottom" | "left";
})

function SheetHeader({ className, ...props }: React.ComponentProps<"div">)

function SheetFooter({ className, ...props }: React.ComponentProps<"div">)

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>)

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>)
```

Экспорты: `Sheet`, `SheetTrigger`, `SheetClose`, `SheetContent`, `SheetHeader`, `SheetFooter`, `SheetTitle`, `SheetDescription`.

Внутренние функции для проверки при изменении: `SheetPortal`, `SheetOverlay`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | React | 18.3.1 |
| `@radix-ui/react-dialog` | SheetPrimitive | 1.1.6 |
| `lucide-react` | XIcon | 0.487.0 |
| `@components/ui/utils` | cn | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: нет; возможны наследуемые токены/utility classes.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
ring-offset-background focus:ring-ring data-[state=open]:bg-secondary absolute top-4 right-4 rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none
size-4
sr-only
```
