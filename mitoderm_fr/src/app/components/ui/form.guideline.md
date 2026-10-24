# UI/form

## Как работает и что сохранять

Form=FormProvider, FormField оборачивает Controller и name context. useFormField связывает getFieldState/useFormState и FormItem id. FormControl Slot задаёт aria-invalid/describedby; Message предпочитает error.message.

## Блоки контента и режим редактора

Редактируемы label/description/static validation templates, не введённые данные. Не ломать Slot единственного child/ref и ids.

## Проверки и особые состояния

required/error/valid, nested contexts, ref focus invalid field, aria-describedby, message fallback. Empty-object context guard не гарантирует понятную ошибку без провайдера.

API и экспорты: [form.tsx](form.tsx). Зависимости и размеры проверять по исходнику и package.json, не по старому снимку.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINES.md)

<!-- docs-nav:end -->
