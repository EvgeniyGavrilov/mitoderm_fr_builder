# Страницы: композиция и данные

Страница выбирает данные, задаёт метаданные и собирает самостоятельные секции через
свой components-list.json. Отдельного фреймворка PageSections нет. Общие требования
к props, стилям и текстам принадлежат [компонентам](../components/GUIDELINES.md).

## Действующий контракт

Публичный index.ts страницы — стабильный импорт; pageRegistry содержит только pages/.
Новые страницы используют identity.json, index.ts, GUIDELINE.md, v1/Page.tsx,
Page.test.tsx и v1/Page/components-list.json. Legacy страницы могут сохранять
исторические имена файлов. У page-обёртки отключены собственные version/edit controls;
вложенные секции остаются независимо редактируемыми.

Список — JSON-массив записей key, componentId, label, props, optional dataSource/hidden.
Key — стабильная позиция, не ID компонента. Компонент ищется через componentRegistry.
Props в JSON сериализуемы, dataSource интерпретируется владельцем и добавляет реальные
runtime-данные. Не помещать JSX/функции в JSON. При hidden=true запись не рендерится,
но остаётся в полном порядке для вычисления соседей вставки.

Страница сама импортирует свой список и задаёт sourceFile универсальному ComponentBuilder.
Границы маркера считаются по исходному массиву, не по отфильтрованным видимым секциям.
Маркеры перед первой/после последней/для пустого списка доступны лишь там, где владелец
их реально отрендерил. Контракт API вставки принадлежит инструкции ComponentBuilder.
Временное отсутствие модуля во время HMR не должно ломать страницу.

## Секции, контент и состояние

Самостоятельную секцию выносить в components/ с публичными props, словарём и версиями.
Она не читает useParams страницы: ProductOverview получает product/line, а
RelatedProducts — уже отфильтрованный список. Данные товара остаются в data/products.
Общие данные не копируются в словарь новой секции. Словарь самой страницы нужен лишь
для её собственного интерфейса/метаданных и регистрируется отдельно в i18n/dictionaries.
LanguageProvider и общий layout/Header/Footer не дублировать внутри страницы.

ProductDetail остаётся универсальным /product/:id fallback. Отдельные Product* страницы
закрепляют productId в identity.json и имеют собственные копии списков секций.
Это изолирует композицию, но не реализации секций и не глобальные версии runtime.
Явная version в назначениях — новый контракт Go, ещё не действующий рендер.

## Создание и роутинг

Образец — templates/page. Серверное создание страницы и назначение из UI роутинга
пока не реализованы. Go должен копировать шаблон, выделять ID/версию и регистрировать
служебные данные; агент меняет содержимое подготовленной версии. Не поручать агенту
переименование, копирование или удаление. Если задача требует отсутствующего API,
это отдельный этап, не ручной обход в генерации.

Создание страницы не назначает URL. Маршруты — отдельный JSON и Go-сервис; страница
регистрируется публичным экспортом в pageRegistry, а не копией маршрута в routes.tsx.
Актуальные возможности меню и ограничения параметров — в routing/README.md.

## Проверки

Страница имеет sibling-тест. Проверять валидные/неизвестные данные, метаданные,
ссылки, языки, порядок/hidden, props каждой секции и собственный sourceFile билдера.
Проверять сохранность соседних списков; jsdom не заменяет browser responsive/RTL preview.

<!-- docs-nav:start -->
[Родительский раздел](../../../README.md)

Дочерние документы:

- [AGENTS.md](AGENTS.md)
- [Home/v1/Home/README.md](Home/v1/Home/README.md)
- [MIGRATION.md](MIGRATION.md)
- [ProductBiospiculeSerumDefense/GUIDELINE.md](ProductBiospiculeSerumDefense/GUIDELINE.md)
- [ProductBiospiculeSerumRenew/GUIDELINE.md](ProductBiospiculeSerumRenew/GUIDELINE.md)
- [ProductDermaRecoveryCream/GUIDELINE.md](ProductDermaRecoveryCream/GUIDELINE.md)
- [ProductDetail/v1/ProductDetail/README.md](ProductDetail/v1/ProductDetail/README.md)
- [ProductExocellMask/GUIDELINE.md](ProductExocellMask/GUIDELINE.md)
- [ProductExonad/GUIDELINE.md](ProductExonad/GUIDELINE.md)
- [ProductExosignalHair/GUIDELINE.md](ProductExosignalHair/GUIDELINE.md)
- [ProductExosignalSpray/GUIDELINE.md](ProductExosignalSpray/GUIDELINE.md)
- [ProductExotechGel/GUIDELINE.md](ProductExotechGel/GUIDELINE.md)
- [ProductMitopen/GUIDELINE.md](ProductMitopen/GUIDELINE.md)
- [ProductMitoscan/GUIDELINE.md](ProductMitoscan/GUIDELINE.md)
- [ProductSpiculeSerumMicroBoost/GUIDELINE.md](ProductSpiculeSerumMicroBoost/GUIDELINE.md)
- [ProductVTechSystem/GUIDELINE.md](ProductVTechSystem/GUIDELINE.md)
<!-- docs-nav:end -->
