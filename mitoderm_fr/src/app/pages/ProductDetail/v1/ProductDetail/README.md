# Список секций универсального ProductDetail

[components-list.json](components-list.json) принадлежит [ProductDetail.tsx](../ProductDetail.tsx).
Маршрут /product/:id выбирает товар; неизвестный ID возвращает к коллекции.
DataSource: product, highlights, related, line. Related исключает текущий товар;
withBottomSpacing highlights зависит от фактического показа related.
Отдельные Product* страницы используют собственные копии списков, не этот файл.
Общие правила и операция вставки описаны в корневом контексте pages.

<!-- docs-nav:start -->
[Родительский раздел](../../../GUIDELINES.md)

<!-- docs-nav:end -->
