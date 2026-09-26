# UI-примитивы: общие правила

Эта библиотека не версионируется автоматически. Для каждого исходного модуля есть
соседний `<name>.guideline.md` с экспортами, сигнатурами, зависимостями, размерами,
потребителями и сценариями проверки. Общий каталог — [COMPONENT_INDEX](../COMPONENT_INDEX.md).

Сначала прочитать [общие требования](../GUIDELINES.md) и [редакторный контракт](../EDITING_CONTRACT.md).

## Контракты

Radix compound Root/Trigger/Content должны оставаться в одном контексте. Меню,
диалоги, tabs и формы не превращать в произвольные div ради новых стилей. Сохранить
native tag, data-slot/state/orientation, aria ids, callbacks, value/defaultValue,
disabled и ref. Для asChild проверить один child и отсутствие лишнего wrapper.

className объединяется через cn, порядок overrides важен. Значения cva variants и
их defaults — публичный API, в том числе exported buttonVariants/badgeVariants.
Изменение generic token не должно неожиданно менять все страницы.

## Размеры и стиль

Примитивы используют семантические --background/foreground/input/border/ring, а не
единую тёмную палитру сайта. Проверять контейнер светлой/тёмной темы. Типовые Button
h9/sm h8/lg h10; Input h9; эти размеры могут быть меньше рекомендованного touch-area
редактора. Не менять размеры всех примитивов без анализа конкретных потребителей.
Портальные popup ограничивать viewport и давать внутренний scroll на малом экране.
Таблицы и carousel могут иметь собственный scroll, не page-wide overflow.

## Редактор и версии

Editable привязка относится к label/description владельца. Не модифицировать value
формы посетителя. Для таблиц/Slot/inline элементов использовать ref registration
существующего DOM, для popup — overlay в корректном portal/focus scope. Селект
версии рядом с каждым Button или TooltipTrigger способен сломать семантику;
использовать внешнюю панель, showVersionControl=false и проверку refs.

Для первой версионируемой UI-семьи определить совместимый публичный facade и fixture
всего compound дерева. Нельзя сделать v2 только для Trigger, оставив Root/Content
от несовместимого контекста. Не менять версии библиотек одновременно с дизайном
без отдельной миграции: особенно Calendar (DayPicker8), Chart (Recharts2), Drawer(Vaul).

## Проверки

Текущие translation тесты не инвентаризируют эту папку. Для изменяемого модуля
проверить native form/keyboard contract, controlled/uncontrolled, refs/focus,
RTL, viewport края и editor event arbitration. Screenshot без keyboard теста
не доказывает корректность модального окна. Читать руководство соответствующей
установленной зависимости; не копировать API другой major-версии.
