# UI/card

## Как работает и что сохранять

Card/Header/Title/Description/Action/Content/Footer — div-based slots с DOM props. CardTitle не гарантирует heading tag; семантику задаёт композиция.

## Блоки контента и режим редактора

Содержательные title/description/children регистрирует владелец, а не каждый generic div. Сохранить grid header/action selectors.

## Проверки и особые состояния

header без/с action, длинный title, разные children, layout без лишнего wrapper.

API и экспорты: [card.tsx](card.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
