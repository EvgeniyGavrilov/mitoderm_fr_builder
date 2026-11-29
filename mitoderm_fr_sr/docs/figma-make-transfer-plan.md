# Перенос дизайна из Figma Make: рабочий план

Статус: **планирование, реализация ещё не начата**.  
Текущий этап: **0 — контракты и исходная проверка**.  
Следующее действие: **собрать маленький реальный архив Figma Make и зафиксировать контракт fixture перед написанием runtime-кода**.

Этот документ одновременно описывает архитектуру, порядок реализации и текущий прогресс. Он является рабочей записью, а не описанием уже существующего API.

## Как продолжать работу после потери чата

1. Прочитать «Текущее состояние», «Журнал сессий» и последние «Открытые решения».
2. Выполнить `git status --short` и посмотреть diff перечисленных в журнале файлов.
3. Не считать задачу завершённой только потому, что файлы созданы. Завершение подтверждается указанными у этапа проверками.
4. Выбрать один незавершённый пункт текущего этапа. Не начинать следующий этап, пока не выполнен критерий выхода текущего, кроме явно указанных параллельных работ.
5. Перед остановкой или исчерпанием контекста:
   - отметить `[x]` только полностью проверенные пункты;
   - незавершённый пункт оставить `[ ]` и описать, что уже сделано;
   - записать следующую команду/действие, ошибки, блокеры и изменённые файлы;
   - обновить «Текущее состояние» и «Журнал сессий»;
   - выполнить доступные проверки и `git diff --check`.

Обозначения: `[ ]` — не завершено, `[x]` — реализовано и проверено. Блокировка не заменяется отметкой о завершении: рядом пишется `БЛОКЕР` и причина.

## Текущее состояние

| Этап | Состояние | Следующий результат |
|---|---|---|
| 0. Контракты и исходная проверка | Не начат | Реальный fixture и зафиксированные границы MVP |
| 1. Независимый Go-сервис и Makefile | Не начат | Сервис запускается отдельно и через общий `make dev` |
| 2. Безопасный импорт архива и каталог | Не начат | Дерево и исходники доступны без записи в frontend |
| 3. Независимая React-библиотека | Не начат | Импорт и деревья работают через mock transport |
| 4. Переносимые preview-окна | Не начат | Источник и цель можно безопасно просматривать |
| 5. Drag-and-drop и подтверждение | Не начат | Drop создаёт только черновик сопоставления |
| 6. Создание версии и агент | Не начат | Fake agent создаёт предсказуемую новую версию |
| 7. Проверка и явная публикация | Не начат | Проверенная версия публикуется без смены назначений |
| 8. Сквозной сценарий ProductCategories | Не начат | Реальный браузерный E2E и восстановление после рестарта |
| 9. Последующее расширение | Не начато | Очистка, visual diff и дополнительные адаптеры |

Текущие блокеры: **нет**.  
Активная задача: **нет**.  
Последняя завершённая работа: **создан план, runtime-файлы функциональности не добавлялись**.

### Исходная проверка проекта перед стартом функциональности

- [x] Frontend: 1081 наборов / 5676 тестов прошли.
- [x] Frontend production build и build в режиме versions прошли.
- [x] Браузерный тест скрытия/показа блоков и компенсации скролла прошёл.
- [ ] Зафиксировать Go baseline непосредственно перед первым изменением: `go -C mitoderm_fr_sr test ./...`, `go -C mitoderm_fr_sr vet ./...`, `go -C mitoderm_fr_sr run ./cmd/checkdocs`.

## Цель и неизменяемые правила

Пользователь выбирает компонент в архиве экспериментального Figma Make-проекта и переносит его на существующий компонент приложения. Система создаёт новую версию с текущим компонентом как основой, а импортированным компонентом как read-only дизайн-источником.

Обязательные инварианты:

1. Сгенерированный Figma-код никогда не перезаписывает текущую версию.
2. Новая версия начинается с копии текущей версии цели. Агент переносит стили, разметку и изображения, сохраняя поведение и публичный контракт.
3. Существующий компонент не заменяется глобально. Публикация не меняет `recommendedVersion`, placements, страницы и маршруты.
4. Импортированный архив не изменяется. Исходник доступен агенту только для чтения.
5. Отдельный Go-процесс не импортирует `manager` и не требует его внутреннего JWT.
6. React-библиотека не импортирует auth, router, registry или файлы приложения. Host-адаптер предоставляет transport, цели и render callbacks.
7. Никаких автоматических `npm install`, новых зависимостей или выполнения scripts из архива.
8. Ни drop, ни открытие preview сами по себе не запускают агента и не изменяют файлы приложения.
9. Live-модель не вызывается в обычных тестах. Основная логика проверяется fake runner.
10. Пользователь явно подтверждает сопоставление и публикацию. Ошибка или отмена не исчезает бесследно.

Не входит в первый MVP: production multi-user, распределённые workers, Figma API вместо архива, автоматическое переключение всех экземпляров, одновременный перенос нескольких компонентов, поддержка произвольных неизвестных зависимостей.

## Принятая архитектура

### Отдельный Go-сервис

Предлагаемые новые точки размещения:

- `mitoderm_fr_sr/cmd/figmatransfer/main.go` — только конфигурация, HTTP server, shutdown;
- `mitoderm_fr_sr/internal/figmatransfer/` — импорт, каталог, операции, локальное состояние и HTTP handlers;
- интерфейсы на реальных границах: `AgentRunner`, `PreviewRenderer`, при необходимости `TransferStore`;
- не создавать отдельные пакеты/классы ради количества файлов. Начать с одного внутреннего пакета и разделять по фактическим обязанностям.

Сервис запускается на loopback, предлагаемый адрес `127.0.0.1:8093`; перед реализацией проверить отсутствие конфликта. Название порта и адреса — конфигурация, а не часть доменной логики.

Связь:

```text
Browser
  → Vite /ui-builder/figma-transfer/*
  → Gateway /api/figma-transfer/* + editor JWT + local check
  → Figma Transfer Service /v1/* + внутренний service token
  → read-only import storage / draft version / AgentRunner
```

Использовать существующий `gateway.NewServiceProxy`, который удаляет браузерный Authorization и подставляет внутренний токен. Если сервис не настроен, Gateway возвращает существующий `service_unavailable`, а UI не утверждает, что операция началась.

Переменные:

- `FIGMA_TRANSFER_LISTEN_ADDR`;
- `FIGMA_TRANSFER_URL` у Gateway;
- `FIGMA_TRANSFER_TOKEN` только у Gateway и сервиса;
- `FIGMA_TRANSFER_DATA_DIR` вне frontend, в общем запуске — внутри игнорируемого `agent-data/figma-transfer`;
- `MITODERM_FRONTEND_DIR` для разрешённого доступа к проекту;
- `CODEX_BIN` для выбранного agent adapter.

Сервис не читает `.env` автоматически. Токен и пути не попадают в JSON frontend, логи или Git.

### Независимая React-библиотека

Новый пакет: `mitoderm_fr/src/figma-make-transfer/`.

Минимальная структура, которая может уменьшаться, но не должна разрастаться без необходимости:

- `index.ts` — публичные exports;
- `types.ts` — transport и доменные типы;
- `FigmaMakeTransfer.tsx` — композиция импорта, деревьев и операции;
- `FloatingPreview.tsx` — независимое немодальное окно;
- `FigmaMakeTransfer.css`;
- sibling-тесты рядом с реализацией.

Host-адаптер приложения: `src/app/agent/FigmaMakeTransferHost.tsx` и отдельный transport-файл, когда появится реальный API. Адаптер подключает `editorFetch`, актуальные component identities/versions, авторизацию и рендер текущего компонента. Библиотека не знает об этих импортах.

Библиотека не регистрируется как обычный компонент сайта и не получает собственную версию через компонентный registry. Это инструмент редактора, аналогичный по независимости `src/context-workspace`.

### Preview

Разделить три разных preview:

1. **Текущая цель:** host рендерит настоящий текущий React-компонент.
2. **Figma-источник:** sandboxed iframe, изолированный от DOM, localStorage и приложения хоста.
3. **Новая неопубликованная версия:** sandboxed iframe либо явный draft-preview адаптер; нельзя требовать публикацию только ради preview.

Для source/draft preview сначала выполнить spike на простом fixture. Предпочтительный вариант — отдельный ограниченный Node/esbuild preview worker с timeout, фиксированными loaders и alias только к уже существующим версиям зависимостей. Не выполнять `postinstall`, arbitrary scripts или полный `npm ci` из архива.

Iframe получает только короткий scoped preview capability, не внутренний service token. `sandbox`, CSP, отсутствие `allow-same-origin` и запрет top navigation обязательны. Если компонент требует неподдержанную зависимость, показывать понятную ошибку и исходный код; не подключать её незаметно.

### Drag-and-drop

Два разных взаимодействия:

- OS archive drop / file picker создаёт import;
- перенос `sourceNodeId` из дерева на стабильный `componentId` цели создаёт локальное сопоставление.

В `dataTransfer` передавать только типизированные ID, не HTML и не путь файловой системы. Цель определяется через host resolver; DOM нужен только для hit-testing. Drop открывает подтверждение `источник → componentId/baseVersion → следующая версия`, но не вызывает мутацию до подтверждения.

## Контракты данных

Черновой TypeScript-контракт библиотеки:

```ts
export interface TransferTarget {
  componentId: string;
  baseVersion: string;
  label: string;
}

export interface TransferRequest {
  importId: string;
  sourceNodeId: string;
  target: TransferTarget;
  clientOperationId: string;
}

export type TransferStatus =
  | "preparing" | "running" | "validating" | "awaiting_publication"
  | "publishing" | "published" | "failed" | "cancelled";

export interface TransferSnapshot {
  transferId: string;
  status: TransferStatus;
  target: TransferTarget;
  draftVersion: string;
  revision: string;
  preview?: { previewId: string; url: string };
  diagnostics: string[];
  error?: { code: string; message: string; retryable: boolean };
}

export interface FigmaTransferTransport {
  uploadArchive(file: File, signal?: AbortSignal): Promise<{ importId: string; revision: string }>;
  loadTree(importId: string, signal?: AbortSignal): Promise<unknown>;
  createTransfer(input: TransferRequest, signal?: AbortSignal): Promise<TransferSnapshot>;
  loadTransfer(transferId: string, signal?: AbortSignal): Promise<TransferSnapshot>;
  cancelTransfer(transferId: string, revision: string, signal?: AbortSignal): Promise<TransferSnapshot>;
  publishTransfer(transferId: string, revision: string, signal?: AbortSignal): Promise<TransferSnapshot>;
}
```

`unknown` у дерева заменить конкретным `ImportTree` до реализации UI. Не оставлять этот временный тип в публичном API.

Правила:

- `componentId` разрешается через identity, а не принимается как путь;
- `baseVersion` обязателен и показан пользователю;
- `clientOperationId` делает повторное подтверждение/отправку идемпотентной;
- `revision` обязателен для cancel/publish и защищает от устаревшего окна;
- ответы содержат ID, относительные логические имена и diagnostics, но не абсолютные пути;
- ошибки имеют стабильный `code`, безопасное `message`, `retryable`;
- неуспешный HTTP response не считается принятым состоянием.

## HTTP API для согласования на этапе 0

Внешний prefix: `/ui-builder/figma-transfer/v1`. Внутри сервиса: `/v1`.

- `POST /imports` — multipart archive; возвращает 201 с `importId`, hash, revision и warnings;
- `GET /imports/{importId}` — состояние/limits/warnings;
- `GET /imports/{importId}/tree` — дерево файлов и распознанных component entry points;
- `GET /imports/{importId}/nodes/{nodeId}/source` — только разрешённый текстовый исходник;
- `POST /imports/{importId}/previews` — подготовить sandbox preview выбранного узла;
- `POST /transfers` — создать операцию с `clientOperationId`; повтор возвращает исходную операцию;
- `GET /transfers/{transferId}` — snapshot для polling и восстановления;
- `POST /transfers/{transferId}/cancel` — с revision; остановить runner, не удалять доказательства работы;
- `POST /transfers/{transferId}/validate` — явный повтор проверок;
- `POST /transfers/{transferId}/publish` — с revision, только из `awaiting_publication`;
- `DELETE /imports/{importId}` — удалить import только при отсутствии активных ссылок;
- `GET /healthz` — только health процесса, без раскрытия проекта.

SSE не требуется для первой версии: начать с polling и AbortSignal. SSE можно добавить позже, не меняя доменную модель.

## Хранение и состояние

Предлагаемая структура данных вне frontend:

```text
agent-data/figma-transfer/
  imports/{importId}/source/...
  imports/{importId}/import.json
  transfers/{transferId}/operation.json
  transfers/{transferId}/logs/...
  previews/{previewId}/...
```

`operation.json` хранит текущий status, revision, request, пути-идентификаторы, ошибки и результаты проверок. Секреты, JWT и service tokens туда не записывать. JSON записывается атомарно через временный файл и rename.

Жизненный цикл transfer:

```text
preparing → running → validating → awaiting_publication → publishing → published
    │          │           │                  │                │
    └──────────┴───────────┴──────────────────┴────────────────┴→ failed / cancelled
```

Допустимые переходы проверяются сервером. `failed` сохраняет draft и diagnostics. Retry не создаёт вторую версию и не дублирует агента. `cancelled` не удаляет draft автоматически. После рестарта `running` не считается живым без проверки процесса: операция переводится в понятное recoverable-состояние и требует явного resume/retry.

## Этап 0 — контракты, fixture и аудит

- [ ] Взять маленький реальный Figma Make-архив с одним простым компонентом, CSS, локальным изображением и хотя бы одним shared import.
- [ ] Сохранить минимальный fixture без приватных данных и тяжёлых бинарников; зафиксировать ожидаемый entry point и зависимости.
- [ ] Выбрать сценарий `ProductCategories`: зафиксировать исходную версию, ожидаемую новую, props, тексты, изображения и неизменяемые scroll/editor-зоны.
- [ ] Прочитать `AGENTS.md`, `src/app/components/GUIDELINES.md`, GUIDELINE цели, текущие `index.ts`, identity, version manifest и тесты.
- [ ] Проверить зависимости fixture против `package.json` и lock-файла; составить список поддерживаемых loaders/aliases без установки новых пакетов.
- [ ] Провести preview spike: простой компонент в sandboxed iframe без доступа к host.
- [ ] Аудировать `internal/entityversion`, `internal/agent/version_draft.go`, `version_publication.go` и `projectconfig`.
- [ ] Явно учесть: существующий `completeVersion` публикует после `turn/completed`; новый сценарий требует ожидания подтверждения. Не вызывать этот путь без адаптации.
- [ ] Решить, какие общие операции версии можно безопасно выделить/вызвать без импорта manager. Не копировать незаметно логику публикации.
- [ ] Зафиксировать HTTP schema, лимиты и ошибки выше; изменения заносить в этот документ.
- [ ] Записать Go/frontend/docs baseline.

**Критерий выхода:** есть воспроизводимый fixture, работающий preview spike, согласованные типы и список переиспользуемых version-операций. Неизвестные зависимости имеют явное поведение.  
**Если останавливаемся:** приложить к журналу путь fixture, результат spike и нерешённые зависимости.

## Этап 1 — отдельный Go-процесс и Makefile

- [ ] Добавить `cmd/figmatransfer` с loopback listener, внутренним bearer token, `/healthz`, таймаутами и graceful shutdown.
- [ ] Добавить доменный `Service` без HTTP-глобального состояния; handlers зависят от него.
- [ ] Добавить `make figma-transfer-build` и `make figma-transfer-run`; standalone run сообщает о нехватке конфигурации.
- [ ] Включить бинарник в общий `build`, не называя его manager/contextworkspace.
- [ ] Добавить порт в управляемую очистку, не завершая чужие процессы вне подтверждённого сценария.
- [ ] Расширить `cmd/dev` четвёртым приложением, общим случайным token, data dir и остановкой всей группы.
- [ ] Добавить Gateway proxy через `NewServiceProxy`, editor/local middleware и тест недоступного сервиса.
- [ ] Обновить README и Makefile help: отдельный и совместный запуск, порт, переменные, ограничение local-only.
- [ ] Тесты: отсутствующий/неверный token, health, invalid listen/data path, shutdown, proxy credential replacement, остановка связки.

**Критерий выхода:** сервис можно запустить отдельно через Makefile и как часть `make dev`; Ctrl+C не оставляет процесс; внутренний token отсутствует в браузере.  
**Проверки:** `go -C mitoderm_fr_sr test -race ./...`, `go -C mitoderm_fr_sr vet ./...`, ручной запуск/остановка standalone и dev.

## Этап 2 — безопасный архив и каталог

- [ ] Реализовать streaming upload с лимитами; начальные предложения — 100 MiB archive, 1 GiB после распаковки, 10 000 файлов, затем подтвердить на fixture.
- [ ] Отклонять абсолютные пути, `..`, drive letters, backslash traversal, symlink, специальные файлы, переполнение размеров и дубликаты нормализованных путей.
- [ ] Не распаковывать `.git`, `node_modules`, `dist` в source tree; читать их метаданные только если это действительно нужно.
- [ ] Вычислить SHA-256 оригинала, сохранить import.json и повторно открыть каталог после рестарта.
- [ ] Индексировать TS/TSX/JS/JSX/CSS/JSON и разрешённые изображения; не исполнять package scripts.
- [ ] Распознавать component entry points и строить дерево; неподдержанные записи возвращать как warnings, а не молча пропускать.
- [ ] Разрешать source/node только внутри import root через `os.Root`/эквивалентную проверку.
- [ ] Найти dependency closure: CSS, изображения, shared modules, aliases; показывать отсутствующие зависимости.
- [ ] Source API возвращает текст только с лимитом и media type; бинарники передаются только preview worker с ограничениями.
- [ ] Проверить повторный import того же содержимого и запрет удаления при активной операции.

**Критерий выхода:** реальный fixture отображается деревом, shared CSS/image читаются, злонамеренные архивы отклоняются, frontend ещё не изменяется.  
**Проверки:** unit/table tests архива, fuzz нормализации путей, race-тесты и восстановление после рестарта.

## Этап 3 — независимая React-библиотека

- [ ] Создать `src/figma-make-transfer` с публичным `index.ts` и конкретными типами.
- [ ] Определить `FigmaTransferTransport` без импорта приложения; mock transport принадлежит тестам.
- [ ] Реализовать archive picker/drop zone, прогресс, empty/loading/error/success и повтор запроса.
- [ ] Реализовать доступное дерево импорта: клавиатура, expanded, selected, warnings, source viewer.
- [ ] Host получает дерево текущих компонентов и `baseVersion`; библиотека не читает identity сама.
- [ ] Добавить host transport через существующий `editorFetch`; проверять response и AbortSignal.
- [ ] Host виден только в разрешённом editor mode после авторизации; отсутствие сервиса показывает unavailable.
- [ ] Не добавлять новые frontend-зависимости. Использовать React/DOM и существующие инструменты.
- [ ] Проверить, что production/public не монтирует инструмент и не получает service token.

**Критерий выхода:** полный import/tree сценарий проходит с mock transport и реальным host transport; библиотека можно перенести без изменения её внутреннего кода.  
**Проверки:** sibling unit-тесты, host integration, frontend build.

## Этап 4 — preview и плавающее окно

- [ ] Реализовать немодальный `FloatingPreview` через portal с `role="dialog"` и доступным именем.
- [ ] Перемещение только за шапку, pointer capture, pointerId, отмена/потеря capture, clamp к viewport.
- [ ] Resize за явный handle с минимальными/максимальными размерами; не перехватывать контент и поля.
- [ ] Поддержать close, сворачивание, Escape, focus return и разумный tab order; не блокировать страницу backdrop.
- [ ] Не сбрасывать position/size при смене preview или обновлении polling.
- [ ] Добавить source preview через sandboxed iframe; capability ограничен previewId и сроком.
- [ ] Добавить host render текущей цели; проверить реальные props и локализацию.
- [ ] Добавить draft preview без регистрации в публичном registry.
- [ ] Показывать unsupported/missing dependency и build error внутри окна без потери основного интерфейса.
- [ ] Проверить mobile viewport, RTL, zoom, scroll и страницу со скрытыми блоками.

**Критерий выхода:** окно можно перемещать/изменять без скачков скролла, источник изолирован, цель и draft используют правильные версии.  
**Проверки:** unit interaction tests и настоящий browser test с измерением геометрии; только jsdom недостаточно.

## Этап 5 — сопоставление drag-and-drop и подтверждение

- [ ] Дать source node перетаскиваемое состояние и клавиатурную альтернативу «Выбрать источник».
- [ ] Host resolver возвращает `componentId`, существующую выбранную версию и label по цели.
- [ ] Подсвечивать только допустимую цель; rejected drop показывает причину.
- [ ] Использовать типизированный payload `{importId, sourceNodeId}` и отклонять чужой/устаревший payload.
- [ ] Drop открывает confirmation с source, target, baseVersion, следующей версией и warnings.
- [ ] До подтверждения не вызывать `POST /transfers`, не запускать агента и не создавать каталог версии.
- [ ] Повторный клик/double submit переиспользует `clientOperationId` и не создаёт дубликат.
- [ ] Закрытие окна/смена import очищает только временное сопоставление, не чужую операцию.
- [ ] Сохранять transferId для восстановления после закрытия окна и обновления страницы.

**Критерий выхода:** source → ProductCategories можно подтвердить с правильной базовой версией; отмена и повтор не создают побочных эффектов.  
**Проверки:** unit DnD/keyboard, идемпотентность API и browser drag/drop.

## Этап 6 — новая версия и AgentRunner

- [ ] Resolve цели через `projectconfig`/identity; запретить произвольные target paths.
- [ ] Выделить/использовать существующее выделение следующей версии под блокировкой; параллельный запрос не получает тот же номер.
- [ ] Скопировать текущую версию цели в draft с сохранением identity-метаданных, props, CSS, словаря, тестов и зон.
- [ ] Импортированный source монтировать/открывать read-only; агент получает конкретный source и dependency closure.
- [ ] Сформировать prompt: цель новая vN, исходная версия не изменяется, переносятся дизайн/assets, сохраняется публичный контракт и поведение.
- [ ] Включить AGENTS/GUIDELINES/GUIDELINE цели, правила библиотек, переводов, компонентных зон и тестов; не дублировать их вручную без необходимости.
- [ ] Ограничить запись runner новой версией и явно разрешёнными новыми assets; запретить archive и другие компоненты.
- [ ] Определить `AgentRunner.Start/Wait/Cancel` или минимальный эквивалент с operation ID и восстановлением.
- [ ] Fake runner в тестах выполняет заранее заданное изменение; live Codex не нужен для CI.
- [ ] Не публиковать по `turn/completed`: переводить в validating, затем awaiting_publication.
- [ ] Сохранять diagnostics после ошибки; retry/resume не копирует версию повторно и не дублирует prompt.
- [ ] Показать состояние и безопасные diagnostics в React, включая остановку и повтор.

**Критерий выхода:** fake runner создаёт новую предсказуемую версию ProductCategories; старая версия и архив не изменились, назначения остались прежними.  
**Проверки:** Go race/unit, повторная операция, отмена, рестарт, параллельные запросы и snapshot тестовой структуры версии.

## Этап 7 — проверки и явная публикация

- [ ] Запускать только необходимые тесты новой версии, translation/dictionary contracts и frontend build.
- [ ] Проверять наличие изображений, локальные imports, допустимые библиотеки, EN/RU/HE и отсутствие новых remote asset URL.
- [ ] Проверять `ComponentLayout`/scroll zones, редакторскую доступность и сохранение props на fixture.
- [ ] Сохранять команды, exit codes и безопасные summaries в operation.json.
- [ ] После успешных проверок открыть side-by-side source/draft preview и список изменений.
- [ ] Publish разрешён только из awaiting_publication с актуальной revision.
- [ ] Использовать существующий `entityversion.Store.Publish`: новая версия становится доступной без смены recommendation и назначений.
- [ ] При изменении identity/base revision вернуть 409 и потребовать новую проверку, не перезаписывать чужую работу.
- [ ] После публикации обновить host catalog/HMR; пользователь отдельно выбирает версию у конкретного экземпляра.
- [ ] Проверить failed validation, отмену, повтор publish, конфликт и восстановление после рестарта.
- [ ] Удалять временные preview/import по явной команде с учётом ссылок; опубликованная версия не зависит от них.

**Критерий выхода:** только проверенная версия доступна для выбора; старые экземпляры не переключились; повтор publish идемпотентен.  
**Проверки:** Go/frontend tests, production build, ручной выбор новой версии и обратное переключение.

## Этап 8 — сквозной ProductCategories и приёмка

- [ ] Подготовить реальный маленький архив с визуально заметным изменением ProductCategories и одним новым изображением.
- [ ] Пройти upload → tree → source preview → drop на ProductCategories → confirmation.
- [ ] Выполнить операцию fake/deterministic runner в автоматическом E2E; live-модель проверять отдельно и вручную.
- [ ] Проверить drag/resize окна во время операции и отсутствие компенсационных скачков страницы.
- [ ] Закрыть и снова открыть инструмент, обновить браузер и перезапустить сервис во время recoverable-состояния.
- [ ] Проверить validation, preview, publish, HMR и явный выбор новой версии у одного экземпляра.
- [ ] Проверить неизменность исходной версии, других компонентов, маршрутов, placements и архива.
- [ ] Проверить EN/RU/HE, RTL, изображения, поведение и доступность.
- [ ] Выполнить полный frontend/Go/docs набор и зафиксировать команды в журнале.
- [ ] Провести отдельную ручную live-agent проверку, не включая её в обычный CI.

**Критерий выхода MVP:** весь пользовательский сценарий работает на реальном архиве, переживает закрытие окна и не требует ручного копирования файлов.  
**Финальные проверки:**

```sh
npm --prefix mitoderm_fr test
npm --prefix mitoderm_fr run build
npm --prefix mitoderm_fr run build -- --mode versions
go -C mitoderm_fr_sr test -race ./...
go -C mitoderm_fr_sr vet ./...
go -C mitoderm_fr_sr run ./cmd/checkdocs
# Плюс отдельный browser E2E этой функциональности.
```

## Этап 9 — после MVP, отдельными решениями

- [ ] Фоновая очистка orphaned imports/previews и политика retention.
- [ ] Visual diff/screenshots и сравнение нескольких viewport.
- [ ] Batch mapping нескольких компонентов с отдельной операцией на каждый.
- [ ] SSE вместо polling, если оно действительно улучшает UX.
- [ ] Альтернативный AgentRunner/PreviewRenderer только при появлении реального второго адаптера.
- [ ] Оценка worktree/изоляции параллельных задач; текущий общий frontend не поддерживает распределённую блокировку.
- [ ] Production-аутентификация, TLS и service identity — отдельный проект, не локальный MVP.

## Открытые решения

Сейчас нет решений, блокирующих начало этапа 0. Во время этапа 0 заполнить:

- [ ] Фактический формат Figma Make-архива и путь component entry point.
- [ ] Минимально необходимые loaders/aliases для preview.
- [ ] Подтверждённые лимиты размеров и файлов.
- [ ] Способ draft preview без публикации в identity.
- [ ] Какие version-операции переиспользуются без связи с manager.
- [ ] Нужен ли импорт повторно по hash как тот же importId или как новая неизменяемая ревизия.

Принятые решения переносить в «Принятую архитектуру», удаляя соответствующий открытый пункт.

## Журнал сессий

### Текущая запись — планирование

- Сделано: изучены Makefile, `cmd/dev`, Gateway proxy, Context Workspace, независимый Video Service, `entityversion`, текущий prepared/published flow и frontend `context-workspace`.
- Проверено перед планированием: полный frontend test suite, обе сборки и browser visibility test прошли.
- Runtime-реализация: отсутствует.
- Следующее действие: этап 0, реальный fixture и preview spike.
- Изменённые файлы: этот план и навигационная ссылка из `mitoderm_fr_sr/README.md`.
- Блокеры: нет.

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
