# UI-примитивы: общие правила

Эта библиотека не версионируется автоматически. Для каждого исходного модуля есть
соседний `<name>.guideline.md` с локальным назначением и сценариями проверки; API и зависимости читаются в исходнике. Общий каталог — [COMPONENT_INDEX](../COMPONENT_INDEX.md).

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
существующего DOM, для popup — overlay в корректном portal/focus scope. Селект версии не вставлять внутрь Button/TooltipTrigger: UI-примитивы не имеют
собственной runtime-обёртки, а поддержка refs/Slot проверяется у потребителя.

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

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

Дочерние документы:

- [accordion.guideline.md](accordion.guideline.md)
- [alert-dialog.guideline.md](alert-dialog.guideline.md)
- [alert.guideline.md](alert.guideline.md)
- [aspect-ratio.guideline.md](aspect-ratio.guideline.md)
- [BeforeAfter/GUIDELINE.md](BeforeAfter/GUIDELINE.md)
- [avatar.guideline.md](avatar.guideline.md)
- [badge.guideline.md](badge.guideline.md)
- [breadcrumb.guideline.md](breadcrumb.guideline.md)
- [button.guideline.md](button.guideline.md)
- [calendar.guideline.md](calendar.guideline.md)
- [card.guideline.md](card.guideline.md)
- [carousel.guideline.md](carousel.guideline.md)
- [chart.guideline.md](chart.guideline.md)
- [checkbox.guideline.md](checkbox.guideline.md)
- [collapsible.guideline.md](collapsible.guideline.md)
- [command.guideline.md](command.guideline.md)
- [context-menu.guideline.md](context-menu.guideline.md)
- [dialog.guideline.md](dialog.guideline.md)
- [drawer.guideline.md](drawer.guideline.md)
- [dropdown-menu.guideline.md](dropdown-menu.guideline.md)
- [form.guideline.md](form.guideline.md)
- [hover-card.guideline.md](hover-card.guideline.md)
- [input-otp.guideline.md](input-otp.guideline.md)
- [input.guideline.md](input.guideline.md)
- [label.guideline.md](label.guideline.md)
- [menubar.guideline.md](menubar.guideline.md)
- [navigation-menu.guideline.md](navigation-menu.guideline.md)
- [pagination.guideline.md](pagination.guideline.md)
- [popover.guideline.md](popover.guideline.md)
- [progress.guideline.md](progress.guideline.md)
- [radio-group.guideline.md](radio-group.guideline.md)
- [resizable.guideline.md](resizable.guideline.md)
- [scroll-area.guideline.md](scroll-area.guideline.md)
- [select.guideline.md](select.guideline.md)
- [separator.guideline.md](separator.guideline.md)
- [sheet.guideline.md](sheet.guideline.md)
- [sidebar.guideline.md](sidebar.guideline.md)
- [skeleton.guideline.md](skeleton.guideline.md)
- [slider.guideline.md](slider.guideline.md)
- [sonner.guideline.md](sonner.guideline.md)
- [switch.guideline.md](switch.guideline.md)
- [table.guideline.md](table.guideline.md)
- [tabs.guideline.md](tabs.guideline.md)
- [textarea.guideline.md](textarea.guideline.md)
- [toggle-group.guideline.md](toggle-group.guideline.md)
- [toggle.guideline.md](toggle.guideline.md)
- [tooltip.guideline.md](tooltip.guideline.md)
- [use-mobile.guideline.md](use-mobile.guideline.md)
- [utils.guideline.md](utils.guideline.md)
<!-- docs-nav:end -->
