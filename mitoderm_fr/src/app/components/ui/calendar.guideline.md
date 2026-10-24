# UI/calendar

## Как работает и что сохранять

React DayPicker версии8, showOutsideDays=true, classNames переопределяемы, components IconLeft/IconRight относятся к этому API. Поддерживать mode single/multiple/range и связанные selection props.

## Блоки контента и режим редактора

Даты и номера дней вычисляемые, не редактируемые labels; locale и форматирование — настройки. Не делать поле rich-text для дня.

## Проверки и особые состояния

range boundaries, disabled/outside days, locale/RTL, month navigation, keyboard, соответствие установленной v8.

API и экспорты: [calendar.tsx](calendar.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
