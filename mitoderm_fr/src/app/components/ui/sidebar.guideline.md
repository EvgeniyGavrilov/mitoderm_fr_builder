# UI/sidebar

## Как работает и что сохранять

SidebarProvider хранит open/openMobile, controlled open/onOpenChange и useSidebar context; Ctrl/Meta+B toggle. Desktop16rem, mobile18rem, icon3rem. Cookie sidebar_state пишется на7дней; чтения cookie самим компонентом нет. Mobile через Sheet, desktop collapsible offcanvas/icon/none.

## Блоки контента и режим редактора

Labels групп/пунктов отдельны от href. Editor keyboard shortcuts не должны конфликтовать с Ctrl+B ввода; overlay учитывает mobile Sheet и скрытую icon подпись.

## Проверки и особые состояния

controlled/uncontrolled, mobile crossing768, all variants/side/collapsible, trigger/rail, cookie write, shortcut внутри ввода; случайная ширина Skeleton не контент.

API и экспорты: [sidebar.tsx](sidebar.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
