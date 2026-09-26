# UI/tooltip: индивидуальная инструкция

Аудит: 2026-09-16. Подсказка для элемента.
Общие требования: [GUIDELINES.md](../GUIDELINES.md).
Редактор: [EDITING_CONTRACT.md](../EDITING_CONTRACT.md).
Семейство UI: [GUIDELINES.md](./GUIDELINES.md).

## Как работает и что сохранять

TooltipProvider, Root/Trigger/Content, delayDuration и portal; нельзя помещать обязательные действия только в tooltip.

Этот модуль сейчас не подключён к createVersionedComponent: публичный импорт
`@components/ui/tooltip` ведёт прямо в файл. Инструкция не обещает автоматическую
смену UI-версий. При изменении существующего модуля сохранить весь список экспортов
и сигнатуры ниже. При введении версий создать отдельный стабильный фасад и обновить
все потребители; compound-компоненты одной библиотеки переключать согласованно.

Не добавлять обязательные props без миграции. Для нового обязательного поля выбрать
общий контракт либо адаптер, сохранить controlled/uncontrolled поведение, onChange/
onSelect callbacks и native/Radix props. Передачу ref проверить отдельно в React18:
тип ComponentProps не доказывает runtime forwarding. Не вставлять общий селект
версий внутрь Slot, trigger, таблицы или inline-композиции.

### Особенность текущей композиции

`Tooltip` сам оборачивает Root в TooltipProvider, у которого delayDuration по
умолчанию 0. Изменение внешнего Provider может не задавать ожидаемую задержку из-за
вложенного Provider. Проверять фактическое поведение, а не только props внешнего дерева.

## Блоки контента и режим редактора

Не делать tooltip редактируемой модалкой. Для редактирования текста открыть инспектор владельца, не держать pointer над недоступной подсказкой.

Регистрацией source/instanceId/blockId управляет владелец содержимого. Примитив не
должен самостоятельно сканировать children и превращать все строки в поля CMS.
Текст сохраняет layout/семантику, выделение реализуется общим overlay или отдельным
visual слоем. Rich HTML и пользовательские значения формы не смешивать с label copy.

## Проверки и особые состояния

hover/focus, Escape, touch отсутствие hover, provider delays и portal positioning.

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

### Фактический API: [tooltip.tsx](tooltip.tsx)

```ts
function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>)

function Tooltip({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>)

function TooltipTrigger({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>)

function TooltipContent({
  className,
  sideOffset = 0,
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>)
```

Экспорты: `Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipProvider`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | React | 18.3.1 |
| `@radix-ui/react-tooltip` | TooltipPrimitive | 1.1.8 |
| `@components/ui/utils` | cn | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: нет; возможны наследуемые токены/utility classes.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
bg-primary fill-primary z-50 size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px]
```
