# Компоненты: общий контракт

Это корневой контекст секций сайта. Особенности конкретного компонента — в его
GUIDELINE.md; для UI-примитивов есть отдельный общий раздел ui/GUIDELINES.md.
Локальные документы не повторяют эти правила и не хранят копии исходников/className.

## Секции и переиспользуемые UI-элементы

Секции страницы — самостоятельные компоненты: не вкладывать одну секцию в другую
для композиции страницы. Существующие вложения (например, BeforeAfter внутри Trust)
проверять и устранять при отдельном приведении проекта к этому стандарту, сохраняя
поведение и данные; само это правило не означает автоматическое изменение страниц.

Кнопки, поля ввода и другие переиспользуемые UI-элементы могут входить в секции.
В дальнейшем для таких элементов планируется отдельная категория редактора и
подсветка другим цветом. Категория и подсветка ещё не реализованы; их контракт и
реализация определяются отдельной задачей.

Слой областей и ссылок относится к компоненту. Видео управляет зонами прокрутки и
окном содержимого; при интеграции слой должен оставаться привязанным к компоненту
и двигаться вместе с ним.

## Публичный API и зависимости

Импортировать через @components/<ID>, не через v1. index.ts — стабильный фасад,
реализации версий совместимы по props, событиям, children и DOM-атрибутам.
Новые обязательные props требуют обновления потребителей или явного адаптера.
Не подменять данные фиктивными значениями и не скрывать несовместимость через any.
Фабрику и адаптеры объявлять вне render. Смена версии remount-ит реализацию.
React ref проверять отдельно: VersionedComponent не обеспечивает forwardRef.
Для якорей композиции секция принимает необязательный `id?: string` и передаёт
его существующему DOM-корню: `<section id={id}>`. Страница задаёт уникальный
`props.id` в своём `components-list.json`. Для списка внутри секции DOM ID
элемента — ``id ? `${id}-${index}` : undefined``, индекс начинается с нуля.
Это привязка к позиции; React key продолжает использовать ключ данных.
Нескольким спискам в одном компоненте нужны разные префиксы, например
`${id}-products-${index}` и `${id}-features-${index}`. Дополнительные обёртки
и автоматическая перезапись DOM ID после рендера для этого не нужны.
Compound-части Radix должны оставаться в одном совместимом контексте; asChild —
один подходящий ребёнок без лишней обёртки.

Использовать имеющиеся React Router, Motion, lucide-react, Radix/UI и Tailwind;
точные API проверять по package.json и установленным типам. Не копировать таблицы
версий пакетов в каждую инструкцию. Не добавлять библиотеку ради уже решённой задачи.

## Единый формат версии

В каждой папке `vN` основной файл — `Component.tsx` с именованным экспортом
`Component`; словарь — `Component.dict.ts` с экспортом `dictionary` (пустой объект,
если собственных текстов нет). `version.json.entry` всегда равен `Component.tsx`.
Связанные тесты и стили называются `Component.test.tsx` и `Component.css`, если они нужны.
Имена внутренних вспомогательных компонентов и их файлов остаются предметными.

Фасад `index.ts` хранит явную таблицу `vN: { Component: Vn, dictionary: VnDictionary }`
и передаёт её фабрике `createVersionedComponent`. Публичное имя компонента, props,
дополнительные экспорты и ID сохраняются в фасаде. Не использовать namespace spread
в таблице: стандартный Go publisher добавляет новую реализацию и словарь именно
в этом формате. Создание папки версии не публикует её; список выбора определяется
зарегистрированными реализациями и `identity.json.versions`.

## Зоны прокрутки и контента

Каждый публичный компонент получает две постоянные React-обёртки через
`VersionedComponent`: `[data-component-scroll-zone]` и `[data-component-content-zone]`.
Обе по умолчанию имеют `display: contents`, без высоты, отступов и overflow.
Новый шаблон сохраняет `<ComponentLayout>` из `@app/component-layout/ComponentLayout`;
фасад не создаёт вторую пару для этого шаблона. Не удалять эту границу при наполнении.
Не дублировать обёртки вручную в старых версиях: общий фасад уже их добавляет.

DOM `id`, классы оформления и семантика остаются на исходном корне внутри зоны.
Не задавать зоне вручную высоту 100vh/длину скролла. Видео-редактор временно задаёт
внешней зоне длину участка, внутренней — окно высотой viewport; движение окна и
прокрутка контента синхронизированы с видео как непрерывный поток соседних блоков. Отключение видео восстанавливает нейтральные стили; React
владеет структурой при удалении, смене версии и перестановке компонентов.
Нельзя переподчинять React DOM-элементы или переопределять методы родительского DOM.

Видео публикует на `[data-component-content-zone]` CSS-переменную
`--scene-anchor-progress` (0–1), `data-scene-anchor-state="before|active|after"`
и `data-scene-content-mode="continuous|switch"`. Компонент может читать их через
CSS-селектор родителя и наследуемую переменную, задавая собственные эффекты на
своём корне или дочерних элементах. Не изменять transform/opacity технической зоны:
её геометрией владеет runtime. Прогресс относится к текущему участку видео до
следующего якоря; у последнего — к оставшемуся видео до `video.end`.
Старые точки точно на конечном таймкоде сохраняют прокрутку текста на неподвижном кадре.
При `video.independentContentScroll` прогресс и состояние описывают весь участок
до завершения обоих путей (видео и контента); ранний конец видео не переключает
компонент и не запускает его исчезновение. Скорость текста хранится в
`video.contentScrollSpeed` как пиксели текста на пиксель внешней прокрутки.
Это расчётный прогресс скролла, не время декодированного кадра и не индикатор
видимости (в непрерывном режиме соседние блоки могут быть видны одновременно).
При отключении видео переменная и атрибуты восстанавливаются; обычный компонент
должен оставаться видимым без них. Эффекты учитывать в prefers-reduced-motion.

Отдельно прокручиваемые элементы списка оборачивать в `ComponentScrollZones`
из того же модуля, со стабильным `key` данных. Выбирать якорем корень непосредственно
внутри зоны, а не вложенный заголовок. Селекторы `parent > section` не проходят
сквозь обёртки: использовать классы корня или явно учитывать зоны. `display: contents`
сохраняет участие содержимого в flex/grid, но не меняет правил CSS-селекторов.
Не применять этот контракт к техническим Radix Slot/asChild-деталям: они не должны
проходить через фасад секции. Сохранять корректную структуру списков и таблиц.

## Тексты и владение

Собственные UI-ключи — в словаре версии *.dict.ts, новые значения — через общий
L(en, ru, he) из @i18n/localized. Некоторые старые исходники используют реэкспорт
из i18n.tsx; не создавать новые локальные L. Сохранять литеральные ключи через satisfies.
Данные товаров/статей принадлежат data, не копируются в словари секций.

Видимый словарный текст: EditableText с translationKey; поля данных сохраняют
field.translationKey. Для несловарной строки допустим children, для доступного API
localized — осознанно, без потери источника данных. as сохраняет HTML/Motion/Link.
Для составных подписей — prefix/suffix; для нескольких ключей — отдельные блоки.
Атрибуты alt/aria-label и метаданные допускают t()/tr(). Placeholder полей — через
EditableInput/EditableTextarea с placeholderKey. Поведение выделения не дублировать
в компонентах: см. EDITING_CONTRACT.md.

Словари секций собираются реестром через ленивые getters. Не читать живые экспорты
во время инициализации циклических модулей и не регистрировать один ключ дважды.
LanguageProvider уже принадлежит приложению.

## Размеры, типографика и адаптивность

- Цвета/шрифты — токены src/styles/theme.css: --mito-*, --font-display, --font-body.
  Переиспользовать стиль соседних секций; новые произвольные цвета не вводить побочно.
- Сохранять существующие max-width, сетки и отступы изменяемой секции. Общей
  обязательной высоты для всех компонентов нет: высота растёт с содержимым.
- Использовать flow/flex/grid; absolute — для декора и существующих наложений,
  не для всего текста. Не ломать table/list/inline/Slot дополнительными div.
- Проверять 320/390/768/1024/1440px, длинные RU/HE строки, RTL и увеличение шрифта.
  Tailwind breakpoint и внутренний useMedia проверять по исходнику, не считать их одним API.
- Сохранять focus-ring, семантические headings, доступные имена, touch и keyboard.
  Hover не должен быть единственным способом выполнить действие. Учитывать reduced motion.
- Canvas/WebGL: содержательный DOM доступен без графики; effect освобождает RAF,
  observers, listeners и GPU-ресурсы. Resize и скрытая вкладка — отдельные сценарии.

## Единый свет между соседними секциями

Один переходящий свет — один декоративный слой и один владелец. Не синхронизировать
два независимых градиента у соседей: это создаёт швы. Допустима общая обёртка с одним
слоем. Декор pointer-events:none и aria-hidden; контент расположен выше него.
Clipping применять к локальному artwork, а не обрезать свет на границе секции.
Проверять stacking contexts, смену версии соседа, mobile/RTL и отсутствие горизонтального
overflow. Правила не дают разрешения глобально снимать overflow у всех компонентов.

## Проверки

До нового поведения запустить/добавить тесты. Проверять props, состояния, языки,
переходы и очистку ресурсов; тесты переводов и jsdom не доказывают геометрию и анимации.
После правки секции — её тесты, dictionary/translationCoverage и сборка; браузерные
проверки выполнять отдельно и явно указывать, если они не выполнены.
Изменение семейства проверять через прямую реализацию и публичный index.ts.

<!-- docs-nav:start -->
[Родительский раздел](../../../README.md)

Дочерние документы:

- [AI_WORKFLOW.md](AI_WORKFLOW.md)
- [BeforeAfter/GUIDELINE.md](BeforeAfter/GUIDELINE.md)
- [COMPONENT_INDEX.md](COMPONENT_INDEX.md)
- [COMPONENT_LIFECYCLE.md](COMPONENT_LIFECYCLE.md)
- [CTA/GUIDELINE.md](CTA/GUIDELINE.md)
- [CookieBanner/GUIDELINE.md](CookieBanner/GUIDELINE.md)
- [EDITING_CONTRACT.md](EDITING_CONTRACT.md)
- [ExocellMaskMain/GUIDELINE.md](ExocellMaskMain/GUIDELINE.md)
- [Footer/GUIDELINE.md](Footer/GUIDELINE.md)
- [Hero/GUIDELINE.md](Hero/GUIDELINE.md)
- [HyphenText/GUIDELINE.md](HyphenText/GUIDELINE.md)
- [ImageWithFallback/GUIDELINE.md](ImageWithFallback/GUIDELINE.md)
- [Intro/GUIDELINE.md](Intro/GUIDELINE.md)
- [LanguageSwitcher/GUIDELINE.md](LanguageSwitcher/GUIDELINE.md)
- [Logo/GUIDELINE.md](Logo/GUIDELINE.md)
- [MyNewComponent1/GUIDELINE.md](MyNewComponent1/GUIDELINE.md)
- [Navbar/GUIDELINE.md](Navbar/GUIDELINE.md)
- [PageHeader/GUIDELINE.md](PageHeader/GUIDELINE.md)
- [Philosophy/GUIDELINE.md](Philosophy/GUIDELINE.md)
- [ProductCategories/GUIDELINE.md](ProductCategories/GUIDELINE.md)
- [ProductHighlights/GUIDELINE.md](ProductHighlights/GUIDELINE.md)
- [ProductOverview/GUIDELINE.md](ProductOverview/GUIDELINE.md)
- [ProductShowcase/GUIDELINE.md](ProductShowcase/GUIDELINE.md)
- [ProductSpotlight/GUIDELINE.md](ProductSpotlight/GUIDELINE.md)
- [RelatedProducts/GUIDELINE.md](RelatedProducts/GUIDELINE.md)
- [Science/GUIDELINE.md](Science/GUIDELINE.md)
- [SpotlightImageMask/GUIDELINE.md](SpotlightImageMask/GUIDELINE.md)
- [TechExplainer/GUIDELINE.md](TechExplainer/GUIDELINE.md)
- [Trust/GUIDELINE.md](Trust/GUIDELINE.md)
- [WhyMitoderm/GUIDELINE.md](WhyMitoderm/GUIDELINE.md)
- [component_b0ac82edf03b71e0226b284f2194a1c9/GUIDELINE.md](component_b0ac82edf03b71e0226b284f2194a1c9/GUIDELINE.md)
- [ui/GUIDELINES.md](ui/GUIDELINES.md)
<!-- docs-nav:end -->
