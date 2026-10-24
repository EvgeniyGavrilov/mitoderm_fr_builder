# RelatedProducts

## Назначение и контракт

Карточки похожих товаров. `products: readonly Product[]` обязателен. Владелец сам
выбирает подходящие товары; ProductDetail фильтрует текущую линейку и исключает
текущий product.id. Компонент не знает о маршруте текущей страницы и не фильтрует
общий каталог. React Router Link используется для `/product/<id>`.

## Поведение и геометрия
Пустой массив возвращает null: без заголовка, секции и лишнего отступа.
При отсутствии image карточка остаётся без img, заголовок и ссылка сохраняются.
Статические названия брендов не переводятся, subtitle и тип применения имеют ключи.
Изображения используют loading=lazy и исходный hover-scale.

Секция pt-20 (80px до заголовка), pb-16 lg:pb-24. Контейнер max-w-[1200px],
px-6 lg:px-10; заголовок mb-8. Сетка: 1 колонка, sm — 2, lg — 3, gap-6.
При последовательном размещении после ProductHighlights владелец может отключить
его нижний отступ, сохраняя исходное расстояние. Сам RelatedProducts не меняет соседа.

## Особенности проверки

Проверять products=[], карточку без image, professional/home и точный href товара. Пустой список должен возвращать null.

## Источники

ID — [identity.json](identity.json); версии и публичные экспорты — [index.ts](index.ts).

- [v1/Component.css](v1/Component.css)
- [v1/Component.dict.ts](v1/Component.dict.ts)
- [v1/Component.tsx](v1/Component.tsx)

Прямые внешние импорты: `react-router`. Версии пакетов — в package.json/lock-файле.

Локальные тесты:

- [v1/Component.test.tsx](v1/Component.test.tsx)

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINES.md)

<!-- docs-nav:end -->
