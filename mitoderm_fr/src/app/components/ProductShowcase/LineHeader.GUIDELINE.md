# LineHeader

Принимает line:ProductLine; форматирует заголовок линейки и связанные подписи. Контент принадлежит line.id. Сохранять типографику, HyphenText и line-зависимые ветви. Для editor binding нужны wordmark.gold, wordmark.rest, slogan и description; label showcase.line принадлежит словарю. Не подменять эти источники line.name и не выделять DOM-разрезанные дефисы.

Публичный импорт — `@components/ProductShowcase`, идентификатор версии общий:
`PRODUCT_SHOWCASE_COMPONENT_ID`. Нельзя регистрировать новую версию семьи без
этого экспорта. Переключение семьи меняет также ProductShowcase и соседний
вспомогательный экспорт. Props выводятся из соответствующей функции v1.

Локальный контекст и ссылки на текущие исходники — [GUIDELINE.md](./GUIDELINE.md).
Общие правила — [GUIDELINES.md](../GUIDELINES.md); редактор — [EDITING_CONTRACT.md](../EDITING_CONTRACT.md).
Тест — [v1/LineHeader.test.tsx](./v1/LineHeader.test.tsx); запуск:

```sh
npm test -- src/app/components/ProductShowcase/v1/LineHeader.test.tsx
```

Проверить все ProductLine, RU/HE, переносы на sm и mobile, отсутствие лишних
DOM wrappers в заголовке, сохранение field binding при v1/v2, а также скрытые
ветви и empty optional fields. Не выводить успех лишь из одного набора данных.

<!-- docs-nav:start -->
[Родительский раздел](GUIDELINE.md)

<!-- docs-nav:end -->
