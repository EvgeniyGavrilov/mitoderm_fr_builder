# UI/form: индивидуальная инструкция

Аудит: 2026-09-16. Связь react-hook-form с label/control/message.
Общие требования: [GUIDELINES.md](../GUIDELINES.md).
Редактор: [EDITING_CONTRACT.md](../EDITING_CONTRACT.md).
Семейство UI: [GUIDELINES.md](./GUIDELINES.md).

## Как работает и что сохранять

Form=FormProvider, FormField оборачивает Controller и name context. useFormField связывает getFieldState/useFormState и FormItem id. FormControl Slot задаёт aria-invalid/describedby; Message предпочитает error.message.

Этот модуль сейчас не подключён к createVersionedComponent: публичный импорт
`@components/ui/form` ведёт прямо в файл. Инструкция не обещает автоматическую
смену UI-версий. При изменении существующего модуля сохранить весь список экспортов
и сигнатуры ниже. При введении версий создать отдельный стабильный фасад и обновить
все потребители; compound-компоненты одной библиотеки переключать согласованно.

Не добавлять обязательные props без миграции. Для нового обязательного поля выбрать
общий контракт либо адаптер, сохранить controlled/uncontrolled поведение, onChange/
onSelect callbacks и native/Radix props. Передачу ref проверить отдельно в React18:
тип ComponentProps не доказывает runtime forwarding. Не вставлять общий селект
версий внутрь Slot, trigger, таблицы или inline-композиции.

## Блоки контента и режим редактора

Редактируемы label/description/static validation templates, не введённые данные. Не ломать Slot единственного child/ref и ids.

Регистрацией source/instanceId/blockId управляет владелец содержимого. Примитив не
должен самостоятельно сканировать children и превращать все строки в поля CMS.
Текст сохраняет layout/семантику, выделение реализуется общим overlay или отдельным
visual слоем. Rich HTML и пользовательские значения формы не смешивать с label copy.

## Проверки и особые состояния

required/error/valid, nested contexts, ref focus invalid field, aria-describedby, message fallback. Empty-object context guard не гарантирует понятную ошибку без провайдера.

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

### Фактический API: [form.tsx](form.tsx)

```ts
type FormFieldContextValue<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> = {
  name: TName;
};

type FormItemContextValue = {
  id: string;
};
```

```ts
FormField = <
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  ...props
}: ControllerProps<TFieldValues, TName>) =>

useFormField = () =>

function FormItem({ className, ...props }: React.ComponentProps<"div">)

function FormLabel({
  className,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root>)

function FormControl({ ...props }: React.ComponentProps<typeof Slot>)

function FormDescription({ className, ...props }: React.ComponentProps<"p">)

function FormMessage({ className, ...props }: React.ComponentProps<"p">)
```

Экспорты: `useFormField`, `Form`, `FormItem`, `FormLabel`, `FormControl`, `FormDescription`, `FormMessage`, `FormField`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | React | 18.3.1 |
| `@radix-ui/react-label` | LabelPrimitive | 2.1.2 |
| `@radix-ui/react-slot` | Slot | 1.1.2 |
| `react-hook-form` | Controller, FormProvider, useFormContext, useFormState, ControllerProps, FieldPath, FieldValues | 7.55.0 |
| `@components/ui/utils` | cn | внутренний модуль |
| `@components/ui/label` | Label | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: нет; возможны наследуемые токены/utility classes.
