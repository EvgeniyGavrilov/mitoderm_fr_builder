# Композиция ProductDetail

`components-list.json` определяет порядок зарегистрированных секций текущей версии.
Каждая запись содержит стабильный key, componentId из components/identity.json,
label и props. `hidden: true` не монтирует компонент и маркер после него.
Границы вставки берутся из полного списка, включая скрытые записи.

Необязательный dataSource выбирает подготовленные страницей runtime-props:

| dataSource | Props |
|---|---|
| product | product и line |
| highlights | highlights и withBottomSpacing |
| related | products той же линейки, кроме текущего |
| line | line: product.line |

Статические props берутся из JSON; runtime-props имеют приоритет. Без dataSource
передаются только props — это стандарт для новой заготовки билдера.
Не помещать в JSON JSX, функции или копии данных товара.

Порядок по умолчанию: ProductOverview → ProductHighlights → RelatedProducts →
TechExplainer → WhyMitoderm. Прежний общий нижний отступ преимуществ/похожих
товаров остаётся у последней видимой из этих секций. RelatedProducts без данных
возвращает null. JSON поддерживает другие порядки; после перестановки проверять
смысловые интервалы между секциями визуально.

Страница выбирает product по useParams, задаёт метаданные, перенаправляет неизвестный
ID на /#collection и рендерит список через componentRegistry. Страница-обёртка
отключает собственную панель версий, не отключая редактор секций.

ComponentBuilder получает sourceFile этого JSON; Ctrl+E над плюсом вызывает общий
Go API. Отдельной серверной настройки ProductDetail нет. Vite подхватывает JSON и
новые модули. API требует авторизацию редактора.

Проверки: ProductDetail.test.tsx, ProductDetail.composition.test.tsx,
ProductDetail.builder.test.tsx и Component.test.tsx каждой выделенной секции.
