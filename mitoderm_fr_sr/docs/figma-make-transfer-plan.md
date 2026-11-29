# Перенос дизайна из приложения: рабочий план

Статус: **видимый вертикальный срез работает на реальном Next.js-проекте: runtime-копия → selector → immutable HTML/PNG → sandbox iframe**.
Основной preview — сохранённый HTML-снимок выбранного элемента; этап 0 завершён на ограниченном fixture.
Следующий шаг: **выбор componentId/baseVersion и DnD/кнопка для создания draft из snapshotId/revision; автоматический runtime launcher остаётся отдельной задачей**.

Документ заменяет прежний основной сценарий «найти TSX → отдельно собрать компонент».
Название файла сохранено для существующих ссылок. Функция работает с Figma Make,
репозиториями приложений, созданных Claude Code, и другими доступными веб-приложениями.
Исторический журнал в конце сохранён; его старые «следующие действия» не определяют текущую очередь.

## Цель и пользовательский сценарий

Пользователь визуально выбирает область на работающей странице, указывает существующий
компонент своего приложения и создаёт новую версию его дизайна. Область может быть частью
React-компонента, несколькими вложенными компонентами или обычной HTML-разметкой.
Совпадение названий/границ исходных и целевых компонентов не требуется.

1. Добавить источник: URL уже работающего приложения; при наличии — репозиторий, архив или папку исходников.
2. Если приложение ещё не запущено — подготовить отдельную рабочую копию, установить её зависимости и запустить на свободном порту.
3. Открыть страницу, выбрать язык, раскрыть меню/вкладку и вручную получить нужное состояние.
4. Выбрать элемент указателем или задать селектор; визуально подтвердить выделенную область.
5. Сохранить DOM, вычисленные стили, ресурсы и контрольный скриншот. Открыть сохранённый HTML в iframe без scripts.
6. Выбрать цель `componentId/baseVersion`, проверить сопоставление и явно создать новую версию.
7. Агент получает точный визуальный образец, DOM/стили/ресурсы и доступные исходники; сохраняет поведение и публичный контракт цели.
8. Проверить новую версию в окружении нашего приложения и отдельно подтвердить публикацию. Назначения существующих экземпляров не меняются.

**Preview — снимок выбранного состояния при заданном viewport, не копия работающего React-приложения.**
Восстановление интерактивности, всех breakpoint, анимаций и серверной логики не требуется для source preview.
Другие состояния и размеры окна захватываются отдельными снимками. Без исходников перенос допустим,
но агенту придётся восстанавливать реализацию по образцу; доступные исходники уменьшают эту работу.

## Как продолжать работу

1. Читать текущее состояние и последнюю запись журнала, затем `git status --short` и diff.
2. Выполнять один проверяемый шаг текущего этапа. Не переключаться на Storybook/универсальный TSX runtime.
3. Отмечать `[x]` только после указанных проверок. Частичный результат и ограничения писать явно.
4. Перед остановкой обновить статус, результаты проверок, изменённые файлы и следующую команду.
5. Не считать весь MVP завершённым после успешного захвата одного fixture.

## Что уже есть и как используется

| Реализованная часть | Решение в новой архитектуре |
|---|---|
| Отдельный Go Figma Transfer, Gateway editor/local auth, внутренний token | Переиспользовать |
| Makefile/dev: четыре процесса, управляемые порты, остановка групп | Переиспользовать; launcher исходных проектов сделать отдельно |
| Безопасный ZIP/folder import, immutable source, каталог, SHA-256, source API | Переиспользовать для исходников и привязки к снимку |
| Независимая React-библиотека и вкладка Figma Make | Переиспользовать, добавить URL/выбор области/HTML-снимки |
| Node/esbuild preview с props и next/image-адаптером | Оставить дополнительным экспериментальным режимом; не расширять ради основного сценария |
| ProductMedia/Next fixture и проверки предыдущего preview | Сохранить как регрессионные; не выдавать за проверку DOM capture |
| Reserve/Publish и существующая инфраструктура agent/version | Переиспользовать на следующих этапах без auto-publish |
| Storybook и ручные stories для каждого компонента | Не требуются |

## Текущее состояние

Новая нумерация относится только к архитектуре захвата элемента.

| Этап | Статус | Критерий выхода |
|---|---|---|
| 0. Контракт и browser spike | Завершён на fixture | Снимок fixture отображается офлайн с ресурсами и подтверждённой геометрией |
| 1. Исходный проект и запуск | В работе: регистрация готова; выбранный проект запущен в отдельной копии вручную | URL связан с source revision; оригинал доступен в отдельной рабочей копии |
| 2. Выбор элемента в браузере | В работе: ручной selector в свежей Chrome-сессии | Точный элемент и состояние подтверждены пользователем |
| 3. Надёжный захват и хранение | В работе: BrowserCapture и immutable store подтверждены на реальной карточке | HTML, PNG, resources и manifest атомарно сохранены, доступны после рестарта |
| 4. UI снимков и preview | В работе: capture, diagnostics, PNG и sandbox iframe работают | Галерея, диагностика, snapshot iframe и повтор захвата работают |
| 5. Исходники, цель и подтверждение | Не начат | Агенту подготовлен ограниченный пакет материалов для конкретной цели |
| 6. Создание версии и агент | Не начат | Fake runner создаёт draft, исходники и назначения не изменяются |
| 7. Проверка и публикация | Не начат | Проверенный draft опубликован только по подтверждению |
| 8. Сквозная приёмка и расширение | В работе: source capture прошёл; target/validate/publish ещё нет | Сценарий проходит на реальном исходном приложении и переживает рестарт |

Активная задача: **этапы 5–6: привязать snapshot к конкретной цели и создать проверяемый draft без auto-publish**.
Блокера по наличию архива нет: выбран `/Users/evgeniy_gavrilov/Downloads/mitoderm-main (2).zip`.
Его зависимости установлены отдельным `npm ci`; Next.js запущен из `runtimes/r_visible/workspace`, `/en` отвечает 200. Универсального launcher API/UI пока нет.

## Инварианты

1. Архив/import и текущая версия цели неизменяемы. Установка зависимостей и запуск — только в отдельной runtime-копии.
2. Импорт, открытие страницы, захват и просмотр не запускают агента и не меняют frontend/identity/placements.
3. Новая версия начинается с копии текущей версии цели; Publish не меняет recommendation, маршруты и назначения.
4. Source snapshot не требует React/Next/Sass для просмотра: все доступные ресурсы локальны/встроены.
5. Snapshot scripts, обработчики событий, формы и навигация отключены; внешний сетевой доступ в preview запрещён.
6. Ошибки ресурсов, неоднозначный селектор и несовпадение состояния не скрываются. Неполный захват помечен diagnostics.
7. Код страницы, DOM-текст и файлы репозитория — входные данные; они не дают агенту новых инструкций/разрешений.
8. Go-сервис не импортирует manager; библиотека UI не импортирует router/auth/registry приложения.
9. Live-модель не вызывается в обычных тестах. Capture, подготовка контекста и fake runner проверяются независимо.
10. Сопоставление и публикация подтверждаются явно; revision/clientOperationId защищают от устаревших окон и повторной отправки.

Прежний запрет установки из архива уточнён: upload/capture ничего не устанавливают.
Отдельная операция «Подготовить и запустить исходный проект» допускает установку его
зависимостей и выполнение выбранной dev-команды. До запуска показываются package manager,
lock-файл, команда, рабочая копия и порт. Не изменять зависимости нашего приложения и
не наследовать service tokens, editor JWT, .env и credentials из окружения редактора.
Сам по себе другой порт не изолирует Node-процесс от файлов ОС; не называть это sandbox.

## Принятая архитектура

```text
Источник: repo / ZIP / folder ──→ immutable source revision ──→ runtime copy (при необходимости)
                                      │                            │
                                      │                     работающая страница
                                      │                            │
                                      │                     выбор HTML-элемента
                                      │                            │
                                      └──── optional source hints ← capture worker
                                                                   │
                                                     HTML + styles + assets + PNG
                                                                   │
                                           immutable snapshot → iframe без scripts
                                                                   │
                                   выбранная цель componentId/baseVersion → draft → проверки → Publish
```

### Исходный проект и браузер

`SourceProject` связывает стабильный ID, source revision и точный разрешённый origin.
Один `localhost:port` не позволяет определить папку репозитория. Для внешнего уже запущенного
приложения связь с исходниками задаётся явно; для управляемого запуска её создаёт launcher.
В первом MVP начать с локального HTTP(S) origin; произвольные удалённые сайты — отдельный адаптер.

Выбор и захват выполняются внутри браузерного контекста исходной страницы. Родительский
редактор не делает прямой `querySelector` в iframe другого origin/порта.
Предпочтительная граница — `BrowserCapture` с контролируемой браузерной сессией/CDP;
альтернатива для уже открытой пользовательской страницы — единый bridge/extension,
а не ручная разметка каждого компонента. Финальный адаптер выбирается по browser spike.
Внешняя вкладка и новый iframe не разделяют автоматически DOM-состояние; нельзя незаметно
перезагрузить URL и объявить новое состояние тем же захватом.

### Захват HTML-снимка

1. Разрешить ровно один видимый элемент. При нуле/нескольких совпадениях остановиться и показать причину.
2. Дождаться используемых шрифтов/изображений с ограниченным ожиданием; зафиксировать viewport, scroll, bounds и время.
3. Снять PNG выбранной области в том же браузерном состоянии.
4. Построить копию DOM в отдельном документе, не перемещая узлы и не меняя исходную страницу.
5. Скопировать computed styles для элемента и потомков, восстановить псевдоэлементы.
6. Сохранить `img.currentSrc`, background/mask/list images, SVG и используемые web fonts; разрешить относительные URL от реального base URL.
7. Не оставлять внешние URL в snapshot. Недоступные ресурсы заменить явным placeholder/нейтральным стилем и добавить diagnostics.
8. Зафиксировать размеры для данного viewport. Сложные transforms, ancestor-dependent layout, portals и fixed/sticky элементы диагностировать отдельно.
9. Удалить scripts, event attributes, iframe/object/embed, формы-навигацию и потенциально исполняемые URL. Ограничить сохраняемое состояние полей; скрытые/password/file inputs не экспортировать.
10. Собрать HTML с CSP `default-src 'none'`, разрешёнными inline styles и только встроенными/local snapshot images/fonts. UI использует `iframe sandbox=""` без allow-scripts и allow-same-origin.
11. Сравнить screenshot исходной области и snapshot при одинаковой геометрии. Низкую точность не выдавать за точный перенос.

`canvas`/WebGL/video фиксируются изображением, если браузер разрешает чтение; иначе warning
и контрольный скриншот. Shadow DOM, cross-origin nested iframe, системные emoji/fonts,
backdrop-filter и сложные CSS cases включаются по проверяемым адаптерам, а не обещаются сразу.
Computed styles фиксируют одно состояние; hover/focus/раскрытые меню/mobile — отдельные captures.

Захват — программная операция. Агент не вычисляет стили, не сериализует DOM и не собирает
ресурсы вручную. `html-to-image` даёт PNG/SVG, а не готовый reusable HTML; SingleFile —
кандидат для движка HTML capture, но его пригодность и условия интеграции нужно проверить
до добавления зависимости. Первый spike может иметь ограниченную реализацию на DOM API.

### Хранение и границы доступа

Существующая цепочка сохраняется:
`Browser → Vite /ui-builder/figma-transfer → Gateway /api/figma-transfer → Service /v1`.
JWT заменяется внутренним token; iframe не получает ни один из них.

```text
agent-data/figma-transfer/
  imports/{importId}/source/...             # уже реализовано, read-only
  projects.json                            # атомарный реестр origin ↔ source revision и retry
  runtimes/{runtimeId}/workspace/...        # изменяемая копия, node_modules, dev-процесс
  captures/{captureId}/operation.json       # статус/отмена/диагностика
  snapshots/{snapshotId}/manifest.json
  snapshots/{snapshotId}/snapshot.html
  snapshots/{snapshotId}/reference.png
  snapshots/{snapshotId}/assets/...
  transfers/{transferId}/operation.json
```

Snapshots записываются через staging + rename. Их revision включает HTML, manifest,
ресурсы и screenshot; повтор захвата создаёт новую ревизию/ID, не переписывает прежний.
Секреты/credentials не входят в manifest/логи. Ресурсы идентифицируются ID/hash и MIME,
а не произвольными filesystem paths. Публичного endpoint с произвольным URL-fetch нет.
Навигации/редиректы и загрузка ресурсов ограничены зарегистрированным источником и явно
разрешёнными asset origins; не давать URL-захвату доступ к произвольным внутренним сервисам.
Сроки жизни runtime/session, отмена, рестарт и cleanup должны быть явными.

### Передача агенту и версии

Пакет переноса содержит snapshot HTML, screenshot, assets, diagnostics и привязку к
исходникам при её наличии. Поиск исходного кода использует текст, классы, ресурсы и source
hints. Соответствие DOM → исходный файл не гарантируется и показывается как подтверждённое
или предположительное. Автоматические dev-метки возможны позже; ручные stories не нужны.

Цель берётся из host identity catalog, не из пути пользователя. `entityversion.Store.Reserve`
выделяет номер, текущая версия копируется в draft. Агент сохраняет props, данные, ссылки,
словари EN/RU/HE и постоянные scroll/content-зоны цели. Сохранять screenshot как картинку
вместо реализации компонента нельзя, если это отдельно не выбрано пользователем.
После `turn/completed` запускаются проверки; auto-publish существующего agent flow не использовать.
`entityversion.Store.Publish` вызывается только после явного подтверждения с актуальной revision.

## Контракты и предлагаемый API

Реализованы import/tree/source, дополнительный `/imports/{id}/previews`, projects,
синхронный `POST /captures` и `GET /snapshots/{id}`. Ниже зафиксирован текущий
MVP-контракт; async sessions/polling/assets endpoints остаются целевыми и **не реализованы**.

```ts
type DesignSource =
  | { kind: "element-snapshot"; snapshotId: string; revision: string }
  | { kind: "source-node"; importId: string; sourceNodeId: string };

type CaptureRequest = {
  projectId: string;
  selector: string;
  clientOperationId: string;
};

type ElementSnapshot = {
  schemaVersion: 1;
  snapshotId: string;
  revision: string;
  projectId: string;
  sourceRevision?: string;
  page: { url: string; selector: string; capturedAt: string };
  viewport: { width: number; height: number; deviceScaleFactor: number };
  bounds: { x: number; y: number; width: number; height: number };
  html: string;
  referencePng: string; // data:image/png;base64,...
  diagnostics: Array<{ code: string; message: string; severity: "warning" | "error" }>;
  stats: { nodes: number; resources: number; resourceBytes: number };
};

type TransferRequest = {
  source: DesignSource;
  target: { componentId: string; baseVersion: string };
  clientOperationId: string;
};
```

- `POST /projects` — зарегистрировать URL/source revision; `GET /projects/{id}` — состояние.
- `POST /projects/{id}/prepare`, `/start`, `/stop` — отдельные операции runtime, не побочный эффект upload.
- `POST /projects/{id}/browser-sessions` — открыть контролируемую страницу.
- `POST /browser-sessions/{id}/selections` — selector/picker, проверка единственности и bounds.
- `POST /captures` — реализованный синхронный capture; `GET /captures/{id}` и `/cancel` — будущий async lifecycle.
- `GET /snapshots/{id}` — реализованное чтение полного immutable пакета; `/html` и `/assets/{assetId}` — будущие endpoints.
- `POST /transfers`, `GET /transfers/{id}`, `/cancel`, `/validate`, `/publish` — подготовка/agent/проверки/публикация.
- Удаление project/import/snapshot — только без активных ссылок; runtime не удаляет исходники.

Целевой async capture lifecycle: `queued → capturing → packaging → ready | failed | cancelled`.
Transfer lifecycle: `preparing → running → validating → awaiting_publication → publishing → published`;
ошибка/отмена сохраняет доказательства работы. После рестарта running не считается живым
без проверки worker/process; требуется recoverable state. SSE в MVP не нужен.

Предварительные capture limits для spike: 2 000 DOM-узлов, 8 MiB HTML, 5 MiB/resource,
20 MiB ресурсов суммарно, 100 ресурсов, 5 секунд на resource, 30 секунд на capture,
viewport/bounds до 4096×4096. В production handler ограничения проверяются повторно;
browser-side лимит не является доверенной валидацией. Лимиты уточнить на реальном проекте.

## Этапы реализации

### Этап 0 — контракт и capture spike

- [x] Переписать архитектуру и разделить существующую реализацию/планы.
- [x] Зафиксировать snapshot как основной визуальный источник; source code — дополнительный контекст.
- [x] Создать воспроизводимый HTML fixture с наследованием, CSS variables, pseudo, image/background, web font и формой.
- [x] Проверить захват DOM/computed styles/resources в настоящем Chrome, без изменения исходной страницы.
- [x] Показать snapshot в iframe без scripts после отключения исходного ресурса; проверить геометрию, цвета, fonts/images и отсутствие зарегистрированных HTTP-запросов viewer.
- [x] Проверить неоднозначный/отсутствующий selector, недоступный ресурс и неподдержанные элементы.
- [x] Зафиксировать ограничения spike и кандидата на основной движок. Spike не подключать как готовый публичный API.

**Выход:** воспроизводимый тест демонстрирует HTML snapshot на ограниченном fixture.
**Проверки:** отдельный browser test; PNG исходной области и снимка; unit проверки sanitization/resource policy по мере выделения функций.

Реализация и ограничения: [capture spike](../internal/figmatransfer/capture/README.md).
`make -C mitoderm_fr_sr figma-capture-test` прошёл в Chrome: 33 DOM-узла,
3 уникальных ресурса (175 930 bytes), шрифт/image/background/pseudo/form state,
неизменность исходного DOM и iframe `sandbox=""` после остановки исходного HTTP server.
Проверены ошибки selector, DOM/resource/HTML limits, отсутствующая картинка и canvas diagnostic.
PNG отличаются на 0,89% пикселей при пороге изменения канала >20; допуск fixture — 3%,
видимое различие — нативное оформление отключённых полей. Это не общий порог точности продукта.
HTML/manifest/PNG сохраняются во временную папку, путь печатает тест; сервер и Chrome закрываются.

Кандидат для продолжения — DOM collector внутри BrowserCapture adapter. Решение не окончательное:
SVG/Shadow DOM, сложные CSS URL, контекст предков и недоступные fonts потребуют этапа 3
и проверки на реальном проекте; при необходимости рассматривается SingleFile adapter.
Новый пользовательский API/UI, постоянное snapshot storage и запуск реального архива ещё не реализованы.

### Этап 1 — SourceProject и runtime

- [x] Добавить первый registration API: существующий importId либо URL без исходников.
- [ ] Расширить source registration: непосредственная локальная папка и repo+commit; сейчас папка сначала проходит существующий import API.
- [x] Хранить origin ↔ source revision, проверять конфликты и не выводить эту связь из номера порта.
- [ ] Для готового локального приложения проверять доступность и не брать владение чужим PID.
- [ ] Для запуска создать runtime-копию; определить package manager/lock и явную команду, без guess-and-run произвольного script.
- [ ] Установка зависимостей — отдельная операция с логом/ошибкой/отменой; не менять import/frontend.
- [ ] Подбирать свободный loopback порт, фиксировать реально объявленный origin, health и процессную группу.
- [ ] Start/stop/restart идемпотентны; Ctrl+C/сбой не оставляет дочерние процессы.
- [ ] Не обещать sandbox ОС; отдельный container adapter при необходимости исполнения недоверенных проектов.

**Выход:** реальный выбранный проект открывается целиком либо выдаёт конкретную ошибку отсутствующего API/env.

### Этап 2 — страница и выбор элемента

- [ ] Открыть страницу в управляемой сессии; пользователь может получить нужное состояние.
- [ ] Picker подсвечивает элемент, показывает bounds/selector/короткий текст, позволяет выбрать родителя.
- [x] Ручной selector — альтернатива; 0/несколько совпадений не выбираются молча.
- [ ] Связать selectionId с session/navigation revision; после навигации/утраты элемента запросить повторный выбор.
- [x] Для другого origin использовать BrowserCapture/bridge, а не читать чужой iframe из редактора.
- [ ] Записывать viewport/scroll/language/theme, когда они доступны; не выдавать повторную загрузку URL за то же состояние.

**Выход:** выбранная область однозначно подтверждена без знания React-компонента/файла.

### Этап 3 — надёжный capture и immutable storage

- [x] Реализовать BrowserCapture adapter, timeout/cancel/ограничения DOM/bytes/resources.
- [ ] PNG и DOM снимать согласованно; мутации во время захвата диагностировать/повторять по явной команде.
- [ ] Сохранять computed styles, pseudo, CSS variables, currentSrc, backgrounds/masks, fonts и SVG.
- [x] Сохранять разрешённое видимое form state, исключать scripts/активные URL и скрытые/password/file поля.
- [ ] Canvas/video/Shadow DOM/portals: поддержка или явные diagnostics, без тихой потери содержимого.
- [x] Повторно валидировать полученный пакет на сервере; убирать внешние resource URL и исполняемые конструкции.
- [x] Атомарно записывать HTML/PNG/manifest, hash/revision; ресурсы встроены как data URL, есть rollback partial и восстановление после рестарта.
- [x] Учитывать dedup ресурсов, CORS/недоступные fonts и отсутствие оригинала после сохранения.

**Выход:** реальный элемент из пользовательского проекта отображается из snapshot без runtime/интернета.

### Этап 4 — библиотека UI и preview

- [ ] Добавить вкладки/режимы «Страница», «Снимки», «Исходники»; source-node preview обозначить дополнительным режимом.
- [x] Selection → capture показывает progress/errors/cancel/retry и не запускает agent.
- [x] Snapshot preview использует sandbox без scripts и внешней сети; оригинал и snapshot имеют раздельные подписи.
- [x] Показывать исходный PNG, HTML snapshot, diagnostics и зафиксированный viewport; resize окна не выдавать за восстановленную адаптивность.
- [ ] Сохранять projectId/snapshotId, восстанавливать выбранный снимок после обновления страницы.
- [ ] Добавить FloatingPreview: move/resize/close/minimize, keyboard/focus, clamp/RTL/mobile, без DOM reparenting компонентов.
- [x] Проверить auth gate/public build, отсутствие token/путей в iframe, остановку polling/requests.

Отмеченные пункты относятся к синхронному capture по ручному selector. Persistent browser session,
picker, gallery и общая поддержка крупных animated/offscreen-контейнеров не считаются завершёнными.

**Выход:** пользователь может захватить и сравнить снимок; доступность и геометрия проверены в браузере.

### Этап 5 — исходники, цель и подтверждение

- [ ] Host предоставляет актуальные componentId/baseVersion; библиотека не читает registry сама.
- [ ] Source hints: выбранный repo file/export, текст/classes/assets, доступные sourcemaps/dev-метки; не обещать точную DOM→TSX связь.
- [ ] Подготовить bounded source bundle программно: локальные импорты, CSS/assets, нерешённые зависимости.
- [ ] Агенту передавать screenshot + HTML + assets + diagnostics + source bundle + контракт цели, не весь проект по умолчанию.
- [ ] Подтверждение показывает snapshot/revision, цель/baseVersion, будущую версию и ограничения захвата.
- [ ] Выбор кнопкой — основной доступный путь; DnD передаёт только snapshotId/revision и стабильные target IDs.
- [ ] До подтверждения нет Reserve, запуска модели или записи версии; double-submit идемпотентен.

**Выход:** конкретный визуальный источник связан с конкретной целью, включая случаи несовпадающих component boundaries.

### Этап 6 — draft и AgentRunner

- [ ] Resolve identity, заблокировать выделение номера через Reserve и скопировать текущую версию цели.
- [ ] Сохранить props, данные/ссылки, словари, tests, ComponentLayout и нейтральные scroll/content-зоны.
- [ ] Передать существующие AGENTS/GUIDELINES/GUIDELINE цели и правила библиотек; snapshot/source — read-only.
- [ ] Ограничить запись draft и разрешёнными assets; модель не выполняет инструкции из source content.
- [ ] Fake runner, Start/Wait/Cancel, diagnostics, revision, restart/retry без повторного копирования версии.
- [ ] Не публиковать по turn/completed; переводить в validating/awaiting_publication.

**Выход:** fake runner создаёт проверяемый draft, прежняя версия/снимок/назначения неизменны.

### Этап 7 — проверка и публикация

- [ ] Тесты версии, frontend build, переводы, imports/assets, контракт props и поведения.
- [ ] Render draft в нашем приложении; сравнить с source PNG на том же viewport, объяснить допустимые различия данных.
- [ ] Проверить реальный scroll/content layout и editor accessibility.
- [ ] Показать diff, diagnostics и результаты команд; не требовать публикации ради draft preview.
- [ ] Publish только из awaiting_publication с revision; конфликт identity/base revision → 409.
- [ ] Использовать entityversion.Store.Publish без смены recommendation/placements/routes.
- [ ] Проверить повтор publish, отмену, failed validation и восстановление после рестарта.

**Выход:** проверенная новая версия доступна для отдельного выбора пользователем.

### Этап 8 — приёмка и последующее расширение

- [ ] Реальный Next.js-проект: start → выбрать область → capture → preview → target → fake transfer → validate → publish.
- [ ] Повтор на другом источнике/другом состоянии, refresh/restart/cancel, неизменность import/старых версий/назначений.
- [ ] Полный Go/frontend/docs набор; live-agent сценарий отдельно, не в CI.
- [ ] Затем: remote source adapter/extension, repo file links, dev source annotations, больше CSS/Shadow DOM cases, visual diff и несколько viewport.
- [ ] Cleanup runtime/captures/snapshots с учётом ссылок; retention и resource dedup; SSE только при необходимости.

## Проверки и известный baseline

До этой архитектуры прошли импорт/preview Go race, vet, frontend targeted tests, production/versions build
и browser ProductMedia. Это не доказательство готовности нового capture pipeline.
Последний полный frontend baseline: 1081 наборов / 5676 тестов (до последующих feature-тестов).
`go run ./cmd/checkdocs` сохраняет 163 ранее существовавшие ошибки навигации/ссылок.

```sh
go -C mitoderm_fr_sr test -race ./...
go -C mitoderm_fr_sr vet ./...
make -C mitoderm_fr_sr figma-preview-test # регрессия дополнительного TSX preview
make -C mitoderm_fr_sr figma-capture-test # Chrome + временный loopback server; CHROME_BIN при необходимости
npm --prefix mitoderm_fr test
npm --prefix mitoderm_fr run build
npm --prefix mitoderm_fr run build -- --mode versions
go -C mitoderm_fr_sr run ./cmd/checkdocs
git diff --check
```

## Открытые решения

- [x] Выбрать DOM collector для текущего MVP: реальная видимая карточка Next.js сохранена и воспроизведена offline; SingleFile остаётся альтернативой для неподдержанных CSS/больших animated-контейнеров.
- [ ] UX управляемого браузера/bridge: как пользователь получает нужное состояние перед capture.
- [ ] Базовый набор поддержанных CSS/ресурсных cases и порог визуальной точности.
- [ ] Политика source runtime установки, scripts/env и восстановления процесса.
- [ ] Storage budget/retention и явное удаление snapshot при ссылках transfer.
- [ ] Draft preview adapter без публикации.

## Журнал новой архитектуры

### 2026-11-29 — автоматический URL по sourceRevision

- Пользовательская ошибка: форма подставляла порт 3000, а ручной `43117` давал origin conflict. Проверка показала, что текущий import — `Design modern website for mitoderm.com2` (revision `f8e9a003…`), тогда как 43117 принадлежит другому проекту `mitoderm-main` (revision `35b5c88d…`). Запрет неявной смены revision сохранён.
- `GET /projects` подключён к UI: после импорта выбирается последний проект с точно совпадающим `sourceRevision`, URL и projectId подставляются автоматически. Если совпадения нет, поле пустое; ложного default `:3000` больше нет. Ручной URL и регистрация сохранены.
- Исходный Vite в Downloads возвращал 500 из-за отсутствующего chunk в собственных `node_modules`. Оригинал не изменялся: создана `runtimes/r_design/workspace`, выполнен `npm ci` по package-lock, entry `index.html` восстановлен только в runtime-копии. Зарегистрирован рабочий origin `http://127.0.0.1:43118/` для текущего immutable import.
- Browser check в реальном editor origin с настоящим transport: URL 43118 выбран автоматически, повторная регистрация не нужна, selector `#categories .group:first-child` создал snapshot `s_awrak5rqlolpkwpmnrvgrchjb2`; sandbox пустой, обращений preview к источнику нет. Прежний селектор `main a[href*="v-tech-serum"]` относится к другому исходному проекту.
- Ошибка навигации теперь включает фактический URL и различает недоступность/redirect. Проверки: полный Go race/vet, 19 targeted frontend-тестов, production и versions builds прошли.
- Универсальный автоматический prepare/start по-прежнему не завершён; для текущего проекта runtime подготовлен отдельно. Следующий продуктовый шаг — launcher и health существующих привязок, затем target/draft по snapshotId.

### 2026-11-29 — видимый HTML preview на реальном Next.js-проекте

- Выполнен вертикальный срез по приоритету пользователя: выбранный ZIP импортирован, отдельная runtime-копия создана в `runtimes/r_visible/workspace`, `npm ci` и Next.js dev выполнены с очищенным окружением. `/en` на loopback отвечает 200; import/frontend редактора не изменялись.
- Добавлены BrowserCapture worker, `POST /v1/captures`, `GET /v1/snapshots/{id}` и атомарный immutable store. Origin документа/ресурсов ограничен сохранённым origin, redirects наружу запрещены, повтор capture идемпотентен, HTML/PNG/manifest восстанавливаются по revision.
- UI Figma Make получил URL/selector registration, progress/cancel/errors, HTML `iframe sandbox=""`, исходный PNG, diagnostics и DnD payload `{kind, snapshotId, revision}`. Drop в цель и создание версии ещё не реализованы; live-модель не вызывалась.
- На реальном проекте выбрана карточка `main a[href*="v-tech-serum"]`: 344×470, 17 DOM-узлов, 7 ресурсов (140 802 bytes), diagnostics пустые. Финальный UI snapshot — `s_csyvl7iy25mxvacuvaviwd2vp2`. Независимый API snapshot `s_nz4gjtgkc3wrucvwmohl7qoewl` возвращён как 201 и прочитан как 200 без изменения пакета.
- Browser E2E: настоящий ZIP input загрузил 415 файлов, регистрация origin/source прошла, iframe имеет `sandbox=""`, нет `src`, HTML 765 038 bytes, обращений preview к `127.0.0.1:43117` нет. Скриншот панели просмотрен; отдельный offline Chrome с заблокированным DNS показал тот же карточный дизайн, source PNG и snapshot PNG просмотрены.
- Исправления по визуальной приёмке: центрирование небольших элементов вместо отрицательных bounds/overlay, ожидание завершения reveal, UTF-8 meta для Unicode, перенос фона непрозрачных предков, fit-content контейнер без белой полосы. Повтор одинакового URL/source revision теперь идемпотентен даже при новом importId одинакового содержимого; другая revision по-прежнему даёт 409.
- Проверки: полный `go test -race ./...`, `go vet ./...`, `make figma-capture-test` (1/1, fixture difference 0,89%), 17 targeted frontend-тестов, production и versions builds прошли. JWT/service token и пути `agent-data` в HTML отсутствуют. Live-модель не вызывалась.
- Ограничения: capture открывает свежую Chrome-сессию и не разделяет состояние внешней вкладки; нет picker/persistent sessions/gallery/FloatingPreview. Полный animated/offscreen `main` дал чёрные области и **не считается успешным захватом**; нужны дополнительные адаптеры и визуальная диагностика. Runtime prepare/start/stop пока выполнены вручную только для выбранного проекта.
- Следующее действие: host предоставляет componentId/baseVersion; по drop/кнопке подтвердить snapshot/revision и цель, затем fake runner создаёт draft через Reserve без auto-publish.
- Изменённые файлы: `internal/figmatransfer/capture*`, `project*`, `http.go`, `service.go`, capture worker/README; frontend `ElementCapture*`, `FigmaMakeTransfer*`, `types.ts`, transport/tests; корневой и сервисный README и этот план. Неожиданных изменений чужих файлов нет.

### 2026-11-29 — SourceProject registration API

- Сделано: добавлены атомарный `projects.json` store и авторизованные `POST /v1/projects`, `GET /v1/projects`, `GET /v1/projects/{id}`. Принимаются локальный HTTP(S) URL, необязательный существующий `importId`, название и `clientOperationId`.
- Origin нормализуется без DNS и связывается с immutable source revision из каталога импорта; URL без исходников не получает выдуманную связь. `localhost` и loopback IP остаются разными origins, повтор operation идемпотентен, другой origin/source для занятого origin или operation key возвращает 409.
- Реестр ограничен 1000 проектами/4 MiB, пишется через временный файл и rename с `os.Root`; чтение валидирует схему, hash/revision, дубликаты и symlink escape. Регистрация не меняет import/frontend, не делает HTTP fetch, не запускает процесс и не берёт владение чужим PID.
- Проверки: targeted `go test -race ./internal/figmatransfer ./cmd/figmatransfer`, полный `go test -race ./...` и `go vet ./...` прошли. Реальный HTTP smoke с собранным сервисом: import=201, create=201, restart/read=200, retry=200, origin conflict=409; source revision совпал, временные данные удалены.
- `git diff --check` прошёл. `go run ./cmd/checkdocs` сохраняет прежние 163 ошибки в 319 Markdown-документах; ошибок в изменённых README/плане нет.
- Осталось в этапе 1: проверка доступности готового приложения, непосредственная регистрация folder/repo+commit, runtime prepare/install/start/stop/restart и их lifecycle. Browser capture/UI и постоянное snapshot storage этим шагом не добавлялись; live-модель не вызывалась.
- Следующее действие: добавить отдельную проверку доступности external project по точному сохранённому origin без redirects и без захвата PID, с timeout и диагностикой; затем перейти к явной runtime-копии.
- Изменённые файлы шага: `internal/figmatransfer/project.go`, `project_http.go`, `project_test.go`, интеграция в `http.go`/`service.go`, `README.md` и этот план. Неожиданных изменений чужих файлов нет.

### 2026-11-29 — переход к HTML snapshot

- Решение пользователя: визуальный источник — выбранный HTML-элемент работающего приложения с вычисленными стилями и ресурсами. Storybook и отдельная сборка каждого компонента не являются обязательным путём.
- Сделано: план переписан; сохранены пригодные импорт/Gateway/UI/version-границы, прежний журнал перенесён в исторический раздел. Установка исходного проекта выделена в отдельный явный runtime-этап.
- Этап 0 завершён: добавлены `capture/capture-element.mjs`, fixture, browser test и README с ограничениями; Makefile получил `figma-capture-test`. Автономный HTML snapshot проверен после остановки исходного сервера, просмотрены оба PNG; расхождение 0,89%.
- Проверки: browser capture test — 1/1; прежний preview worker — 3/3; Node syntax checks и `git diff --check` прошли. `checkdocs`: прежние 163 ошибки в 319 Markdown-документах; новые ссылки/навигация исправны. Новый API/UI capture пока отсутствует. Go/frontend runtime в этом шаге не менялся; полный regression suite не повторялся.
- Тестовый viewer использует самостоятельный HTML-файл с sandbox iframe; инъекция большого srcdoc через CDP Runtime.evaluate зависала, поэтому не используется в harness. Это не готовый transport для UI.
- Следующее действие: этап 1 — добавить SourceProject store и registration API для URL/importId с origin/source revision, тестами конфликтов и восстановления; затем отдельные prepare/start/stop операции runtime.


## Исторический журнал прежней архитектуры

Следующие записи сохранены как история выполненной работы. Старые статусы и следующие действия не актуальны.


### Текущая запись — планирование

- Сделано: изучены Makefile, `cmd/dev`, Gateway proxy, Context Workspace, независимый Video Service, `entityversion`, текущий prepared/published flow и frontend `context-workspace`.
- Проверено перед планированием: полный frontend test suite, обе сборки и browser visibility test прошли.
- Runtime-реализация: отсутствует.
- Следующее действие: этап 0, реальный fixture и preview spike.
- Изменённые файлы: этот план и навигационная ссылка из `mitoderm_fr_sr/README.md`.
- Блокеры: нет.

### Начало реализации — этапы 0 и 1

- Сделано: Go baseline; sandbox-preview spike; контракт ProductCategories; аудит версий; отдельный `cmd/figmatransfer` и `internal/figmatransfer`; health/auth boundary; graceful shutdown; Gateway proxy; Makefile build/run; четвёртый процесс в `cmd/dev`; документация.
- Проверено: `go test ./...`, `go vet ./...` до изменений; после изменений `go test -race ./...`, `go vet ./...`, `make build`; standalone `make figma-transfer-run` с health=200, missing/wrong token=401 и authenticated unknown route=404. Порт 8093 освобождён, smoke data удалены.
- Preview spike: React + CSS + SVG собраны существующим esbuild, iframe без allow-same-origin изолирован от DOM/localStorage хоста. Временные файлы удалены.
- Осталось: реальный новый архив, его зависимости и финальные лимиты; ручной `make dev` smoke на свободных портах.
- Текущая ошибка/блокер: нового архива нет; 8080/8092 заняты существующими процессами. Они не останавливались. `checkdocs` сохраняет 163 уже существующие ошибки в других документах; новых ошибок плана/сервисных ссылок в выводе нет.
- Следующее действие: получить архив и завершить этап 0; когда порты свободны, выполнить `make -C mitoderm_fr_sr dev`, проверить health/запуск всей связки и Ctrl+C. Этап 2 пока не начинать.
- Изменённые файлы: `mitoderm_fr_sr/cmd/figmatransfer/*`, `internal/figmatransfer/*`, `manager/figma_transfer*`, `manager/main.go`, `cmd/dev/main*`, `Makefile`, корневой README, README сервиса и этот план.
- Неожиданные изменения чужих файлов: нет. Live-модель не вызывалась.

### 2026-11-29 — проверка изменений и рабочий импорт через интерфейс

- Пользователь уточнил: ZIP/папку нужно выбирать в интерфейсе; затем указал конкретный `/Users/evgeniy_gavrilov/Downloads/mitoderm-main (2).zip`. Ранее просмотренный `Design modern website...zip` не используется как выбранный проект.
- Исправления проверки: launcher больше не передаёт унаследованные service tokens в Vite; порты Go-сервисов настраиваются и согласованы с Vite; `make dev` не вызывает принудительную очистку портов. Добавлен тест Figma proxy с JWT редактора и заменой credentials.
- Реализовано: staging/атомарная публикация импорта, ZIP SHA-256, hash папки, неизменяемые файлы, каталог и source API, предупреждения зависимостей/SCSS, лимиты, защита путей/типов файлов, чтение через `os.Root`. Повтор создаёт новый importId, не изменяет прежний импорт.
- UI: независимый пакет `src/figma-make-transfer`; вкладка Figma Make в редакторе; ZIP picker/drop, folder picker, загрузка/отмена/повтор, вложенные каталоги с native details, поиск, текстовый source viewer, предупреждения. Отдельный transport использует `editorFetch`; библиотека не импортирует auth/router/registry приложения.
- Проверено: полный `go test -race ./...`, `go vet ./...`, `make build`; отдельно fixture/race и fuzz `FuzzCleanImportPath` (83 469 проверок); 39 frontend-тестов затронутых модулей; production и versions build. Предупреждение Vite о крупных chunks сохраняется. `checkdocs`: прежние 163 ошибки, новых ошибок в изменённых документах нет.
- Реальная связка: `make dev PORT=18080 CONTEXT_PORT=18092 FIGMA_TRANSFER_PORT=18093`, Vite 5175. Пользовательский архив вернул 201: 415 файлов и 87 замечаний; source ProductMedia читается, запросы без JWT и прямые без service token возвращают 401. После рестарта тот же hash и 415 файлов восстановлены.
- Browser smoke в headless Chrome: реальный file input загрузил выбранный ZIP; folder input загрузил 9 файлов fixture; source с `next/image` прочитан; desktop 1200×900 и mobile 390×844 просмотрены. Live-модель и scripts импортированного проекта не запускались.
- Ctrl+C завершил четыре приложения; исходные процессы на 8080/8092/5173/5174 не затронуты. Импорты тестового сеанса остались в игнорируемом `agent-data/figma-transfer`.
- Осталось: точный анализ экспортов и dependency closure, удаление импорта с учётом ссылок, сохранение выбранного importId в UI, каталог целей, preview, DnD, создание/проверка/публикация новой версии. Имена TSX/JSX сейчас обозначены кандидатами, а не гарантированными entry points. Next.js/SCSS требуют отдельного preview-решения; установка зависимостей не выполнялась.
- Следующее действие: реализовать dependency closure на сохранённом fixture с `@/*`, CSS/SCSS и ресурсами; затем подключить цели через host adapter. Не заявлять весь MVP завершённым.
- Изменённые файлы: `internal/figmatransfer/*` и `testdata/next-project`, `cmd/figmatransfer/*`, `cmd/dev/main*`, `manager/main.go`, `manager/figma_transfer*`, `manager/listen_test.go`, Makefile/README; frontend `src/figma-make-transfer/*`, `src/app/agent/FigmaMakeTransferHost*`, `figmaTransferTransport*`, `AgentChat.tsx`, Vite config/test; этот план.
- Неожиданных изменений чужих файлов нет; текущие версии компонентов, identity и placements не менялись.

### 2026-11-29 — визуальный source preview ProductMedia

- Сделано по запросу следующего шага: `POST /imports/{id}/previews`, отдельный embedded Node/esbuild worker, runtime closure, CSS Modules/CSS-совместимый SCSS, фиксированные aliases, локальный img-адаптер `next/image`, выбор изображения из импорта.
- UI: кнопка «Открыть preview» у выбранного TSX/JSX, имя экспорта, JSON props, изображение для `props.image`, повторная сборка, отмена, ширина панели/320/768 px. Ошибки сборки/рендера не закрывают форму. Для ProductMedia предлагаются явно демонстрационные props. Компонент отображается inline; FloatingPreview ещё предстоит.
- Изоляция: авторизованный JSON передаёт HTML в iframe `sandbox="allow-scripts"` без same-origin; CSP запрещает connect/frame/worker/form, внешние изображения и scripts. Ни JWT, ни service token не передаются. Worker не выполняет импортированные модули на сервере, не загружает их configs/scripts и не устанавливает зависимости.
- Проверки: полный `go test -race ./...` и `go vet ./...`; затем targeted race для изменённого пакета. Три Node-теста проверили реальный fixture, shared imports/assets, отказ для Sass/неизвестных пакетов/remote image/выходящего symlink и отсутствие исполнения source/config. Тринадцать frontend-тестов импорта/preview/transport/host прошли; production и versions build прошли.
- Реальный HTTP smoke: ProductMedia из указанного пользователем ZIP собран через Vite/Gateway, ответ 201. Runtime closure — TSX, SCSS и выбранное изображение; type-only products import удалён esbuild и не потребовал копирования данных.
- Browser smoke в Chrome: fallback с текстом ProductMedia отрисован, CSS border-radius равен 24px. После изменения props и выбора локального WEBP изображение загрузилось (naturalWidth 853), alt обновился. Проверены desktop 1200×900 и mobile 390×844. Из iframe обращения к parent.document/localStorage и fetch в Gateway заблокированы. Lazy-image проверен после прокрутки preview в видимую область.
- Ограничения: это стенд отдельного компонента, не весь Next.js-сайт. Нет Sass-компилятора, остальных Next.js API, автоматически подключённых провайдеров/глобальных стилей и шрифтов. Неизвестная зависимость даёт 422; timeout — 504. Полная геометрия FloatingPreview, сравнение с текущей целью и draft ещё не реализованы.
- Изменённые файлы этого шага: `internal/figmatransfer/preview.go`, `preview_process_*`, `preview_test.go`, `preview/worker.mjs`, `preview/worker.test.mjs`, service/http/import; frontend `ComponentPreview*`, types/index/FigmaMakeTransfer/CSS и transport/tests; Makefile/README и этот план.
- Следующее действие: добавить переносимое FloatingPreview и host-каталог текущих целей. Продолжить точное распознавание экспортов; не считать весь MVP завершённым. Live-модель не вызывалась, версии приложения и импортированные исходники не менялись.

### Шаблон следующей записи

```text
Дата/сессия:
Этап и пункт:
Что реально сделано:
Что проверено (команды и результат):
Что осталось в незавершённом пункте:
Текущая ошибка/блокер:
Следующее конкретное действие/команда:
Изменённые файлы:
Неожиданные изменения чужих файлов:
```


<!-- docs-nav:start -->
[Родительский раздел](../README.md)

<!-- docs-nav:end -->
