# Страницы: композиция и данные

Страница выбирает данные, задаёт метаданные и собирает самостоятельные секции через
свой components-list.json. Отдельного фреймворка PageSections нет. Общие требования
к props, стилям и текстам принадлежат [компонентам](../components/GUIDELINES.md).

## Действующий контракт

Публичный index.ts страницы — стабильный импорт; pageRegistry содержит только pages/.
Все страницы имеют identity.json, index.ts, GUIDELINE.md; каждая версия — version.json и agent-context.json.
Контракт паспортов общий с компонентами: [карта проекта](../config/README.md).
Новые страницы используют v1/Page.tsx,
Page.test.tsx, v1/agent-context.json и v1/components-list.json. Legacy страницы могут сохранять
исторические имена файлов. У page-обёртки отключены собственные version/edit controls;
вложенные секции остаются независимо редактируемыми.

Список — JSON-массив записей key, componentId, label, props, optional dataSource/hidden.
Key — стабильная позиция, не ID компонента. Компонент ищется через componentRegistry.
Props в JSON сериализуемы, dataSource интерпретируется владельцем и добавляет реальные
runtime-данные. Не помещать JSX/функции в JSON. Каждая запись рендерится через
`PageBlock` из versioning с sourceFile/blockKey/hidden. Он не добавляет DOM;
при hidden=true запись не монтируется в публичном режиме, но в dev:versions
чекбокс «Показать скрытые блоки» в карте роутинга или рядом с её launcher
показывает её полупрозрачно для выбора через Ctrl+E.
Не отбрасывать hidden-записи перед PageBlock. Полный порядок сохраняется для
вычисления соседей вставки. Флажок и удаление со страницы сохраняются через Go:
контракт описан в [runtime версий](../versioning/README.md).

Для перестановки секций стрелками панели использовать `usePageOrder` с исходным
JSON-массивом. Его актуальный массив нужен и для рендера, и для `before`/`after`
ComponentBuilder; возвращённый `order` передавать каждому `PageBlock`. Стабильный
React key остаётся `block.key`, чтобы перестановка сохраняла состояние секций.

Страница сама импортирует свой список и задаёт sourceFile универсальному ComponentBuilder.
Границы маркера считаются по исходному массиву, не по отфильтрованным видимым секциям.
Маркеры перед первой/после последней/для пустого списка доступны лишь там, где владелец
их реально отрендерил. Контракт API вставки принадлежит инструкции ComponentBuilder.
Временное отсутствие модуля во время HMR не должно ломать страницу.

## Идентичность и контекст версии

identity.json принадлежит сущности, а не её версии. ID берётся из него в index.ts;
старые именованные экспорты сохранены, общий экспорт — Page/PAGE_ID/getVersions.
Дополнительные поля, например productId, не удаляются при копировании версии.
У каждой существующей версии есть agent-context.json с kind=page, entityId,
version, entityPath (относительно pages/), guidelinePath и prompts. Шаблон содержит
тот же файл. Существующие prompts не заменяются при заполнении отсутствующих файлов.

Go использует EntityKind и Config.LocateVersion: корни и имена identity/контекста/
общей инструкции читаются из project.json. RebindFor меняет производные поля копии,
сохраняя prompts и дополнительные данные. Команда заполнения отсутствующих файлов:
`go run ./cmd/pagecontexts -frontend <frontend-root>` из папки Go-сервиса.
Она требует уже существующий корректный identity и не создаёт новую страницу.

Это подготовка структуры: чат/API копирования страниц ещё не подключены. Старый
API контекста компонентов остаётся совместимым; типизированный контекст страниц
подключается отдельным этапом. Список компонентов находится в корне версии рядом
с реализацией: vN/components-list.json. Дополнительная папка Page/Home не нужна.
Автоматическое определение адреса списка для скопированной версии — следующий этап.

## Секции, контент и состояние

Самостоятельную секцию выносить в components/ с публичными props, словарём и версиями.
Она не читает useParams страницы: ProductOverview получает product/line, а
RelatedProducts — уже отфильтрованный список. Данные товара остаются в data/products.
Общие данные не копируются в словарь новой секции. Словарь самой страницы нужен лишь
для её собственного интерфейса/метаданных и регистрируется отдельно в i18n/dictionaries.
LanguageProvider и общий layout/Header/Footer не дублировать внутри страницы.

ProductDetail остаётся универсальным /product/:id fallback. Отдельные Product* страницы
закрепляют productId в identity.json и имеют собственные копии списков секций.
Это изолирует композицию, но не реализации секций. Явная version блока сохраняется
в его списке и используется рендером; версии назначений маршрутов пока не подключены.

## Создание и роутинг

Образец — templates/page. Форма в карте роутинга создаёт Page v1 и маршрут через
POST /ui-builder/routes. Go копирует пресет, проверяет имя и URL, связывает паспорт
и контекст и сохраняет назначение. При ошибке записи маршрута новая папка удаляется.
Агент меняет содержимое подготовленной версии. Не поручать агенту
переименование, копирование или удаление. Если задача требует отсутствующего API,
это отдельный этап, не ручной обход в генерации.

Создание из карты сразу назначает URL; маршруты хранятся в отдельном JSON. Страница
регистрируется публичным экспортом в pageRegistry, а не копией маршрута в routes.tsx.
Актуальные возможности меню и ограничения параметров — в routing/README.md.

## Проверки

Для сбора требований текущего сайта и копирования актуальных версий запустить
`make -C mitoderm_fr_sr collect-components`. Прямой вызов из корня репозитория:
`go run mitoderm_fr/src/app/pages/collect-components.go`.
Скрипт записывает [components-required.json](components-required.json):
объект `componentId → {versions, prepareScript, sourceDir, targetDir, copyPaths}` без
повторов, с постоянным порядком. Оба пути задаются относительно текущего frontend-корня:
`sourceDir` — исходный каталог компонента, `targetDir` — путь внутри заданного
`paths.clientRoot` с сохранением структуры проекта. Каждый элемент
`copyPaths` копируется из `sourceDir` в `targetDir`; каталоги копируются целиком
рекурсивно. Список включает все общие файлы/каталоги компонента и только выбранные
каталоги версий, включая их стили, словари, медиа, тесты и метаданные. Наличие каталогов
выбранных версий и prepare.go каждого компонента проверяется до записи JSON.

После атомарной замены JSON скрипт запускает prepareScript каждого компонента в порядке
его ID. Компонентный prepare.go читает свежий план, генерирует сокращённый index.ts и
копирует только versions из него в targetDir; отдельно запускать компонентные скрипты
после общей команды не нужно. Это подготовка исходников, а не production-сборка:
общие @app/@i18n и runtime остаются внешними зависимостями копий.

Каждая версия страницы имеет components-list.json, указанный в composition из version.json.
Если управляемых секций нет, стандартное значение — пустой массив `[]`. Он не заменяет
собственную TSX-разметку старой страницы. Прямые импорты `@components/...` из приложения
и выбранных версий также включаются в план: без явной версии берётся recommendedVersion,
а пути `@components/ID/vN/...` и `../vN/...` сохраняют указанную версию.

Страницы и их версии выбираются по routes.json; пути читаются из project.json.
Явная версия блока имеет приоритет, иначе используется recommendedVersion компонента.
Скрытые блоки пропускаются. Страницы без composition в version.json по-прежнему
пропускаются с предупреждением: это неполный формат версии страницы.
При ошибке входных данных предыдущий JSON сохраняется. При ошибке prepare.go свежий JSON
остаётся записанным, а выполнение останавливается на проблемном компоненте; уже обновлённые
копии других компонентов глобально не откатываются. Исходники страниц не изменяются.

Тест скрипта: `go test collect-components.go collect-components_test.go`.

Страница имеет sibling-тест. Проверять валидные/неизвестные данные, метаданные,
ссылки, языки, порядок/hidden, props каждой секции и собственный sourceFile билдера.
Проверять сохранность соседних списков; jsdom не заменяет browser responsive/RTL preview.

<!-- docs-nav:start -->
[Родительский раздел](../../../README.md)

Дочерние документы:

- [AGENTS.md](AGENTS.md)
- [ArticleDetail/GUIDELINE.md](ArticleDetail/GUIDELINE.md)
- [Events/GUIDELINE.md](Events/GUIDELINE.md)
- [Home/GUIDELINE.md](Home/GUIDELINE.md)
- [Journal/GUIDELINE.md](Journal/GUIDELINE.md)
- [Legal/GUIDELINE.md](Legal/GUIDELINE.md)
- [MIGRATION.md](MIGRATION.md)
- [ProductBiospiculeSerumDefense/GUIDELINE.md](ProductBiospiculeSerumDefense/GUIDELINE.md)
- [ProductBiospiculeSerumRenew/GUIDELINE.md](ProductBiospiculeSerumRenew/GUIDELINE.md)
- [ProductDermaRecoveryCream/GUIDELINE.md](ProductDermaRecoveryCream/GUIDELINE.md)
- [ProductDetail/GUIDELINE.md](ProductDetail/GUIDELINE.md)
- [ProductExocellMask/GUIDELINE.md](ProductExocellMask/GUIDELINE.md)
- [ProductExonad/GUIDELINE.md](ProductExonad/GUIDELINE.md)
- [ProductExosignalHair/GUIDELINE.md](ProductExosignalHair/GUIDELINE.md)
- [ProductExosignalSpray/GUIDELINE.md](ProductExosignalSpray/GUIDELINE.md)
- [ProductExotechGel/GUIDELINE.md](ProductExotechGel/GUIDELINE.md)
- [ProductMitopen/GUIDELINE.md](ProductMitopen/GUIDELINE.md)
- [ProductMitoscan/GUIDELINE.md](ProductMitoscan/GUIDELINE.md)
- [ProductSpiculeSerumMicroBoost/GUIDELINE.md](ProductSpiculeSerumMicroBoost/GUIDELINE.md)
- [ProductVTechSystem/GUIDELINE.md](ProductVTechSystem/GUIDELINE.md)
- [SpecialistDetail/GUIDELINE.md](SpecialistDetail/GUIDELINE.md)
- [Specialists/GUIDELINE.md](Specialists/GUIDELINE.md)
<!-- docs-nav:end -->
