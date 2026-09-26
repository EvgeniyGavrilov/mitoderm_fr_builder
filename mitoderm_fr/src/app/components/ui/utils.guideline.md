# UI/utils: индивидуальная инструкция

Аудит: 2026-09-16. Объединение CSS-классов.
Общие требования: [GUIDELINES.md](../GUIDELINES.md).
Редактор: [EDITING_CONTRACT.md](../EDITING_CONTRACT.md).
Семейство UI: [GUIDELINES.md](./GUIDELINES.md).

## Как работает и что сохранять

cn(...inputs:ClassValue[]) = twMerge(clsx(inputs)); сначала условные значения, затем разрешение Tailwind-конфликтов. Сохранять тип и порядок аргументов.

Этот модуль сейчас не подключён к createVersionedComponent: публичный импорт
`@components/ui/utils` ведёт прямо в файл. Инструкция не обещает автоматическую
смену UI-версий. При изменении существующего модуля сохранить весь список экспортов
и сигнатуры ниже. При введении версий создать отдельный стабильный фасад и обновить
все потребители; compound-компоненты одной библиотеки переключать согласованно.

Не добавлять обязательные props без миграции. Для нового обязательного поля выбрать
общий контракт либо адаптер, сохранить controlled/uncontrolled поведение, onChange/
onSelect callbacks и native/Radix props. Передачу ref проверить отдельно в React18:
тип ComponentProps не доказывает runtime forwarding. Не вставлять общий селект
версий внутрь Slot, trigger, таблицы или inline-композиции.

## Блоки контента и режим редактора

Нет DOM и редакторных блоков. Не принимать произвольные классы из непроверенного пользовательского текста.

Регистрацией source/instanceId/blockId управляет владелец содержимого. Примитив не
должен самостоятельно сканировать children и превращать все строки в поля CMS.
Текст сохраняет layout/семантику, выделение реализуется общим overlay или отдельным
visual слоем. Rich HTML и пользовательские значения формы не смешивать с label copy.

## Проверки и особые состояния

false/null/arrays/objects, конфликтующие px/text classes, custom tokens, порядок override.

Проверить 320/390/768/1024px и используемые breakpoint, длинные EN/RU/HE подписи,
keyboard/touch, focus-ring, disabled/error/open состояния. Для portal-контента
отдельно проверять overflow, focus scope, scroll и overlay редактора. Все className
и токены ниже — текущие факты, а не гарантия визуальной доступности.

Для этого UI-модуля sibling-тест сейчас не найден.
Общий translationCoverage исключает components/ui. При функциональном изменении
добавить тесты поведения и browser preview, затем `npm test` и `npm run build`.
Для типовой миграции нужен отдельный настроенный tsc, Vite build его не заменяет.

## Текущие прямые потребители

- [alert-dialog.tsx](alert-dialog.tsx)
- [pagination.tsx](pagination.tsx)
- [tabs.tsx](tabs.tsx)
- [card.tsx](card.tsx)
- [slider.tsx](slider.tsx)
- [popover.tsx](popover.tsx)
- [progress.tsx](progress.tsx)
- [input-otp.tsx](input-otp.tsx)
- [chart.tsx](chart.tsx)
- [hover-card.tsx](hover-card.tsx)
- [sheet.tsx](sheet.tsx)
- [scroll-area.tsx](scroll-area.tsx)
- [resizable.tsx](resizable.tsx)
- [label.tsx](label.tsx)
- [navigation-menu.tsx](navigation-menu.tsx)
- [accordion.tsx](accordion.tsx)
- [drawer.tsx](drawer.tsx)
- [tooltip.tsx](tooltip.tsx)
- [alert.tsx](alert.tsx)
- [switch.tsx](switch.tsx)
- [calendar.tsx](calendar.tsx)
- [breadcrumb.tsx](breadcrumb.tsx)
- [radio-group.tsx](radio-group.tsx)
- [command.tsx](command.tsx)
- [toggle-group.tsx](toggle-group.tsx)
- [avatar.tsx](avatar.tsx)
- [menubar.tsx](menubar.tsx)
- [dialog.tsx](dialog.tsx)
- [badge.tsx](badge.tsx)
- [sidebar.tsx](sidebar.tsx)
- [table.tsx](table.tsx)
- [separator.tsx](separator.tsx)
- [button.tsx](button.tsx)
- [toggle.tsx](toggle.tsx)
- [checkbox.tsx](checkbox.tsx)
- [dropdown-menu.tsx](dropdown-menu.tsx)
- [select.tsx](select.tsx)
- [textarea.tsx](textarea.tsx)
- [input.tsx](input.tsx)
- [skeleton.tsx](skeleton.tsx)
- [context-menu.tsx](context-menu.tsx)
- [form.tsx](form.tsx)
- [carousel.tsx](carousel.tsx)

## Технический паспорт и точные сигнатуры

### Фактический API: [utils.ts](utils.ts)

```ts
function cn(...inputs: ClassValue[])
```

Экспорты: `cn`.

Прямые зависимости и используемые символы:

| Модуль | Символы | Объявленная версия |
| --- | --- | --- |
| `clsx` | clsx, ClassValue | 2.1.1 |
| `tailwind-merge` | twMerge | 3.2.0 |

CSS-переменные, непосредственно использованные здесь: нет; возможны наследуемые токены/utility classes.
