# UI/input-otp: индивидуальная инструкция

Аудит: 2026-09-16. Одно OTP-поле с визуальными слотами.
Общие требования: [GUIDELINES.md](../GUIDELINES.md).
Редактор: [EDITING_CONTRACT.md](../EDITING_CONTRACT.md).
Семейство UI: [GUIDELINES.md](./GUIDELINES.md).

## Как работает и что сохранять

OTPInput props и containerClassName; InputOTPSlot index читает slots из контекста. Group/Separator — визуальная композиция; fake caret не второй input.

Этот модуль сейчас не подключён к createVersionedComponent: публичный импорт
`@components/ui/input-otp` ведёт прямо в файл. Инструкция не обещает автоматическую
смену UI-версий. При изменении существующего модуля сохранить весь список экспортов
и сигнатуры ниже. При введении версий создать отдельный стабильный фасад и обновить
все потребители; compound-компоненты одной библиотеки переключать согласованно.

Не добавлять обязательные props без миграции. Для нового обязательного поля выбрать
общий контракт либо адаптер, сохранить controlled/uncontrolled поведение, onChange/
onSelect callbacks и native/Radix props. Передачу ref проверить отдельно в React18:
тип ComponentProps не доказывает runtime forwarding. Не вставлять общий селект
версий внутрь Slot, trigger, таблицы или inline-композиции.

## Блоки контента и режим редактора

OTP является секретным пользовательским вводом, не сохранять в CMS/снимок контента. Только подписи/инструкции извне.

Регистрацией source/instanceId/blockId управляет владелец содержимого. Примитив не
должен самостоятельно сканировать children и превращать все строки в поля CMS.
Текст сохраняет layout/семантику, выделение реализуется общим overlay или отдельным
visual слоем. Rich HTML и пользовательские значения формы не смешивать с label copy.

## Проверки и особые состояния

вставка кода, maxLength, slot index, disabled, focus/caret, keyboard и отсутствие утечки значения в editor metadata.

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

### Фактический API: [input-otp.tsx](input-otp.tsx)

```ts
function InputOTP({
  className,
  containerClassName,
  ...props
}: React.ComponentProps<typeof OTPInput> & {
  containerClassName?: string;
})

function InputOTPGroup({ className, ...props }: React.ComponentProps<"div">)

function InputOTPSlot({
  index,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  index: number;
})

function InputOTPSeparator({ ...props }: React.ComponentProps<"div">)
```

Экспорты: `InputOTP`, `InputOTPGroup`, `InputOTPSlot`, `InputOTPSeparator`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `react` | React | 18.3.1 |
| `input-otp` | OTPInput, OTPInputContext | 1.4.2 |
| `lucide-react` | MinusIcon | 0.487.0 |
| `@components/ui/utils` | cn | внутренний модуль |

CSS-переменные, непосредственно использованные здесь: нет; возможны наследуемые токены/utility classes.

Точные статические классы из текущего исходника (включая повторяемые responsive состояния; динамические className читать в исходнике):

```text
pointer-events-none absolute inset-0 flex items-center justify-center
animate-caret-blink bg-foreground h-4 w-px duration-1000
```
