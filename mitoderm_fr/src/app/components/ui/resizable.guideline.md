# UI/resizable

## Как работает и что сохранять

react-resizable-panels Group/Panel/Handle; withHandle добавляет декоративный grip. Сохранить direction, min/max/defaultSize, onLayout и доступные handle props.

## Блоки контента и режим редактора

Редактируемый текст внутри panel, не grip. После resize пересчитать rect overlays; не блокировать drag при обычном view.

## Проверки и особые состояния

horizontal/vertical, keyboard resize, min/max, persisted layout у потребителя, touch.

API и экспорты: [resizable.tsx](resizable.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
