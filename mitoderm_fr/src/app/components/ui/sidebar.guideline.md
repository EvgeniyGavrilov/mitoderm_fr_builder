# UI/sidebar: индивидуальная инструкция

Аудит: 2026-09-16. Адаптивная боковая навигация.
Общие требования: [GUIDELINES.md](../GUIDELINES.md).
Редактор: [EDITING_CONTRACT.md](../EDITING_CONTRACT.md).
Семейство UI: [GUIDELINES.md](./GUIDELINES.md).

## Как работает и что сохранять

SidebarProvider хранит open/openMobile, controlled open/onOpenChange и useSidebar context; Ctrl/Meta+B toggle. Desktop16rem, mobile18rem, icon3rem. Cookie sidebar_state пишется на7дней; чтения cookie самим компонентом нет. Mobile через Sheet, desktop collapsible offcanvas/icon/none.

Этот модуль сейчас не подключён к createVersionedComponent: публичный импорт
`@components/ui/sidebar` ведёт прямо в файл. Инструкция не обещает автоматическую
смену UI-версий. При изменении существующего модуля сохранить весь список экспортов
и сигнатуры ниже. При введении версий создать отдельный стабильный фасад и обновить
все потребители; compound-компоненты одной библиотеки переключать согласованно.

Не добавлять обязательные props без миграции. Для нового обязательного поля выбрать
общий контракт либо адаптер, сохранить controlled/uncontrolled поведение, onChange/
onSelect callbacks и native/Radix props. Передачу ref проверить отдельно в React18:
тип ComponentProps не доказывает runtime forwarding. Не вставлять общий селект
версий внутрь Slot, trigger, таблицы или inline-композиции.

## Блоки контента и режим редактора

Labels групп/пунктов отдельны от href. Editor keyboard shortcuts не должны конфликтовать с Ctrl+B ввода; overlay учитывает mobile Sheet и скрытую icon подпись.

Регистрацией source/instanceId/blockId управляет владелец содержимого. Примитив не
должен самостоятельно сканировать children и превращать все строки в поля CMS.
Текст сохраняет layout/семантику, выделение реализуется общим overlay или отдельным
visual слоем. Rich HTML и пользовательские значения формы не смешивать с label copy.

## Проверки и особые состояния

controlled/uncontrolled, mobile crossing768, all variants/side/collapsible, trigger/rail, cookie write, shortcut внутри ввода; случайная ширина Skeleton не контент.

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

### Фактический API: [sidebar.tsx](sidebar.tsx)

```ts
type SidebarContextProps = {
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean) => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
};
```

```ts
function useSidebar()

function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange: setOpenProp,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
})

function Sidebar({
  side = "left",
  variant = "sidebar",
  collapsible = "offcanvas",
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  side?: "left" | "right";
  variant?: "sidebar" | "floating" | "inset";
  collapsible?: "offcanvas" | "icon" | "none";
})

function SidebarTrigger({
  className,
  onClick,
  ...props
}: React.ComponentProps<typeof Button>)

function SidebarRail({ className, ...props }: React.ComponentProps<"button">)

function SidebarInset({ className, ...props }: React.ComponentProps<"main">)

function SidebarInput({
  className,
  ...props
}: React.ComponentProps<typeof Input>)

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">)

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">)

function SidebarSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Separator>)

function SidebarContent({ className, ...props }: React.ComponentProps<"div">)

function SidebarGroup({ className, ...props }: React.ComponentProps<"div">)

function SidebarGroupLabel({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & { asChild?: boolean })

function SidebarGroupAction({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean })

function SidebarGroupContent({
  className,
  ...props
}: React.ComponentProps<"div">)

function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">)

function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">)

function SidebarMenuButton({
  asChild = false,
  isActive = false,
  variant = "default",
  size = "default",
  tooltip,
  className,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
  isActive?: boolean;
  tooltip?: string | React.ComponentProps<typeof TooltipContent>;
} & VariantProps<typeof sidebarMenuButtonVariants>)

function SidebarMenuAction({
  className,
  asChild = false,
  showOnHover = false,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
  showOnHover?: boolean;
})

function SidebarMenuBadge({
  className,
  ...props
}: React.ComponentProps<"div">)

function SidebarMenuSkeleton({
  className,
  showIcon = false,
  ...props
}: React.ComponentProps<"div"> & {
  showIcon?: boolean;
})

function SidebarMenuSub({ className, ...props }: React.ComponentProps<"ul">)

function SidebarMenuSubItem({
  className,
  ...props
}: React.ComponentProps<"li">)

function SidebarMenuSubButton({
  asChild = false,
  size = "md",
  isActive = false,
  className,
  ...props
}: React.ComponentProps<"a"> & {
  asChild?: boolean;
  size?: "sm" | "md";
  isActive?: boolean;
})
```

Экспорты: `Sidebar`, `SidebarContent`, `SidebarFooter`, `SidebarGroup`, `SidebarGroupAction`, `SidebarGroupContent`, `SidebarGroupLabel`, `SidebarHeader`, `SidebarInput`, `SidebarInset`, `SidebarMenu`, `SidebarMenuAction`, `SidebarMenuBadge`, `SidebarMenuButton`, `SidebarMenuItem`, `SidebarMenuSkeleton`, `SidebarMenuSub`, `SidebarMenuSubButton`, `SidebarMenuSubItem`, `SidebarProvider`, `SidebarRail`, `SidebarSeparator`, `SidebarTrigger`, `useSidebar`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | React | 18.3.1 |
| `@radix-ui/react-slot` | Slot | 1.1.2 |
| `class-variance-authority` | VariantProps, cva | 0.7.1 |
| `lucide-react` | PanelLeftIcon | 0.487.0 |
| `@components/ui/use-mobile` | useIsMobile | внутренний модуль |
| `@components/ui/utils` | cn | внутренний модуль |
| `@components/ui/button` | Button | внутренний модуль |
| `@components/ui/input` | Input | внутренний модуль |
| `@components/ui/separator` | Separator | внутренний модуль |
| `@components/ui/sheet` | Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle | внутренний модуль |
| `@components/ui/skeleton` | Skeleton | внутренний модуль |
| `@components/ui/tooltip` | Tooltip, TooltipContent, TooltipProvider, TooltipTrigger | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: `--sidebar-width-icon`, `--sidebar-width`, `--sidebar-border`, `--sidebar-accent`.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
bg-sidebar text-sidebar-foreground w-(--sidebar-width) p-0 [&>button]:hidden
sr-only
flex h-full w-full flex-col
group peer text-sidebar-foreground hidden md:block
bg-sidebar group-data-[variant=floating]:border-sidebar-border flex h-full w-full flex-col group-data-[variant=floating]:rounded-lg group-data-[variant=floating]:border group-data-[variant=floating]:shadow-sm
size-4 rounded-md
h-4 max-w-(--skeleton-width) flex-1
```
