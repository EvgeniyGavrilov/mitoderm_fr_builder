# LineFootnote

Принимает line:ProductLine; отображает только tr(line.footnote). Данные принадлежат line.id, а не индексу вывода. Сохранять типографику: mt-16, 0.66rem, uppercase, tracking 0.42em, золотой текст; не менять источник поля.

Публичный импорт — `@components/ProductShowcase`, идентификатор версии общий:
`PRODUCT_SHOWCASE_COMPONENT_ID`. Нельзя регистрировать новую версию семьи без
этого экспорта. Переключение семьи меняет также ProductShowcase и соседний
вспомогательный экспорт. Props выводятся из соответствующей функции v1.

Локальный контекст и ссылки на текущие исходники — [GUIDELINE.md](./GUIDELINE.md).
Общие правила — [GUIDELINES.md](../GUIDELINES.md); редактор — [EDITING_CONTRACT.md](../EDITING_CONTRACT.md).
Тест — [v1/LineFootnote.test.tsx](./v1/LineFootnote.test.tsx); запуск:

```sh
npm test -- src/app/components/ProductShowcase/v1/LineFootnote.test.tsx
```

Проверить все ProductLine, RU/HE, переносы на sm и mobile, отсутствие лишних
DOM wrappers в заголовке, сохранение field binding при v1/v2, а также скрытые
ветви и empty optional fields. Не выводить успех лишь из одного набора данных.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINE.md)

<!-- docs-nav:end -->
