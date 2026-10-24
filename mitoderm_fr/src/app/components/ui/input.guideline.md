# UI/input

## Как работает и что сохранять

Все input props включая type,value,defaultValue,onChange,name,disabled,aria-invalid. Сохранить controlled/uncontrolled и DOM-семантику; класс md:text-sm отличается от mobile text-base.

## Блоки контента и режим редактора

Значение пользователя не content; label/placeholder/описание редактировать через schema владельца. Void element не может иметь дочерний overlay.

## Проверки и особые состояния

email/password/file по применению, keyboard, disabled, invalid, placeholder EN/RU/HE, controlled update.

API и экспорты: [input.tsx](input.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
