# Go-сервис

Общий запуск — в родительском README. Серверы запускаются без EDITOR_LOGIN/PASSWORD.
Код и пояснения функций находятся рядом; Markdown не дублирует исходники построчно.

## Точки входа и пакеты

- [manager/main.go](manager/main.go): публичный HTTP Gateway, JWT, workspace и маршруты.
- [cmd/dev/main.go](cmd/dev/main.go): запуск Gateway, Context Workspace, Figma Transfer и Vite, ожидание и остановка процессов.
- [cmd/contextworkspace/main.go](cmd/contextworkspace/main.go): независимый внутренний read-only Markdown API.
- [cmd/figmatransfer/main.go](cmd/figmatransfer/main.go): отдельный процесс переноса компонентов Figma Make.
- `internal/gateway`: фиксированный loopback reverse proxy и замена внешних credentials внутренними.
- `internal/contextworkspace`: физическое дерево, логические связи и чтение Markdown.
- `internal/figmatransfer`: безопасный импорт ZIP/папки, каталог и чтение исходников; генерация ещё не реализована.
- `internal/auth`: локальная БД пользователей, bcrypt, JWT и RequireEditor.
- `internal/componentbuilder`: создание из шаблона, переименование, удаление, откат;
  [редактирование пунктов SceneNavMenu](../mitoderm_fr/src/app/versioning/scene-nav/README.md):
  назначение блока, переименование и добавление через PATCH `/api/components/placements/scene-nav-target`
  (чтение — из JSON страницы).
- [internal/componentareas](internal/componentareas/README.md): слои ссылок в отдельном link-areas.json; изображения принадлежат компоненту. API и совместимость SpotlightImageMask v5.
- `internal/projectconfig`: карта путей и проверка новых контрактов без миграции runtime.
- `internal/routing`: изменение существующих path с ревизией.
- `internal/agent`: процессы Codex, профили, аккаунты, HTTP и подготовка запроса.
- Документы Figma, изображений и сборки контекста перечислены ниже.

## Окружение и доступ

### Форма MitoCard на Vercel

`make prepare-app` создаёт `../mitoderm_fr/client` с сайтом и отдельной Go-функцией
`api/mitocard.go`. Деплой запускается из этой папки: `vercel deploy` для preview.
Публикация production — отдельный шаг после проверки preview.
Маршрут `/ui-builder/mitocard/application` направляется на функцию; остальные
маршруты редактора в публичный API не включены.

В окружении Vercel для Preview и Production нужны `MITOCARD_SMTP_USERNAME`,
`MITOCARD_SMTP_PASSWORD` (секрет) и `MITOCARD_FORM_RECIPIENT`.
`MITOCARD_SMTP_HOST` и `MITOCARD_SMTP_PORT` по умолчанию — `smtp.gmail.com` и `587`.
Настройки те же, что в [AWS workspace](../cloud/workspace/README.md).
Изменение окружения применяется к новому деплою. SMTP-код общий с AWS;
при упаковке он копируется в `mitocard/`, поскольку Vercel компилирует входной
обработчик в собственном модуле, которому недоступен исходный `internal/mitocard`.
`.env*`, локальные архивы и служебные каталоги исключены через `.vercelignore`.

Проверки: `go test ./internal/mitocard ./api ./cmd/preparevercel` и отправка
явно помеченной тестовой заявки через `/mitocard` на preview.
Ответ `200 {"ok":true}` для корректной заявки с пустым `companyWebsite`
означает, что SMTP принял письмо; попадание во входящие проверяется у получателя.

### Локальные сервисы

CODEX_BIN переопределяет отдельный бинарник; иначе используется установка из agents.
MITODERM_FRONTEND_DIR переопределяет автопоиск соседнего frontend. Go не читает .env
автоматически. Полный набор обработчиков и ограничений — в manager/main.go.

JWT выдаётся на час после проверки логина/пароля из frontend. Ключ подписи создаётся
при запуске в памяти: после перезапуска нужен новый вход. Пользователь локальной БД —
только для разработки. Нет регистрации, refresh-token и production-защиты от перебора.
Editor API требуют RequireEditor и проверку локального запроса; не обходить middleware.
Персональные папки выбираются по пользователю из проверенного JWT, не по email из запроса.

`make dev` задаёт `CONTEXT_WORKSPACE_URL` и `FIGMA_TRANSFER_URL` для Gateway,
loopback-адреса и данные независимых сервисов, а также генерирует общий внутренний token
на один запуск. Токен получают только Go-процессы, не frontend. Прямой доступ к внутренним
API требует этот токен. Для отдельного `make context-run` задайте его самостоятельно
(минимум 24 символа).

Figma Transfer использует `FIGMA_TRANSFER_DATA_DIR` вне frontend; в общем запуске это
игнорируемый `agent-data/figma-transfer`. Для standalone задайте этот путь и
`FIGMA_TRANSFER_TOKEN`, затем выполните `make figma-transfer-run`. Сейчас реализованы
health, авторизованные `POST /v1/imports`, `GET /v1/imports/{id}`,
`GET /v1/imports/{id}/tree`, `GET /v1/imports/{id}/nodes/{nodeId}/source`.
Upload принимает multipart: одно поле `archive` с ZIP либо поля `file:<relative path>`
для файлов выбранной папки. `POST /v1/imports/{id}/previews` принимает
`nodeId`, `exportName`, объект `props` и необязательный `imageNodeId`.
Ответ содержит `previewId`, HTML для sandboxed `srcDoc`, зависимости и диагностику.
`POST /v1/projects` регистрирует локальный HTTP(S) URL и необязательный `importId`
с `clientOperationId`; `GET /v1/projects` и `GET /v1/projects/{id}` читают реестр.
Origin связывается с immutable source revision. Повтор того же URL/revision идемпотентен,
включая новый importId с идентичным содержимым; смена страницы или revision даёт 409.
Регистрация не проверяет доступность URL, не запускает процесс и не берёт владение чужим PID.
Runtime и transfer endpoints ещё не подключены.
Проверки и оставшаяся работа описаны в [плане](docs/figma-make-transfer-plan.md).

Preview worker использует Node.js из PATH и уже установленные frontend esbuild/React.
Сборка ограничена 7 секундами, Node heap — 128 MiB; загружаются только найденные
зависимости (до 24 MiB суммарно, 8 MiB на файл). Конфиги, scripts и зависимости архива
не выполняются и не устанавливаются. Поддержаны TS/TSX/JS/JSX, CSS Modules,
CSS-совместимый SCSS, `@/` → `src/`, `figma:asset/` и локальные изображения.
`next/image` заменён явным img-адаптером; остальные Next.js-модули и Sass-конструкции
дают диагностику. Глобальные стили и провайдеры проекта автоматически не подключаются.
Проверка worker: `make figma-preview-test`. Preview не изменяет импорт или frontend.

Основной сценарий — выбор элемента на работающей странице и сохранение HTML-снимка
с вычисленными стилями, ресурсами и контрольным PNG. `POST /v1/captures` принимает
`projectId`, `selector` и `clientOperationId`; ответ содержит `snapshotId`, revision,
автономный HTML, PNG как data URL и диагностику. `GET /v1/snapshots/{id}` восстанавливает
тот же пакет после перезапуска. BrowserCapture открывает URL в отдельном Chrome и
разрешает сетевые запросы только внутри зарегистрированного origin. UI вкладки Figma Make
показывает HTML в `iframe sandbox=""` и не передаёт токены в снимок.
Fixture-регрессия: `make figma-capture-test` (Chrome, при необходимости `CHROME_BIN`).
Описание и ограничения: [BrowserCapture](internal/figmatransfer/capture/README.md).
Автоматический prepare/install/start/stop исходного проекта ещё не подключён: для capture
URL должен принадлежать уже запущенной отдельной копии. Runtime lifecycle остаётся в [плане](docs/figma-make-transfer-plan.md).

`make dev` не завершает процессы, занимающие порты. `PORT`, `CONTEXT_PORT`,
`FIGMA_TRANSFER_PORT` задают отдельные порты (по умолчанию 8080/8092/8093).
Например: `make dev PORT=18080 CONTEXT_PORT=18092 FIGMA_TRANSFER_PORT=18093`.
Launcher согласует адрес Gateway с Vite через серверную `MITODERM_GATEWAY_URL`;
внутренние токены удаляются из наследуемого окружения и передаются нужным сервисам.

## API и файлы

В dev frontend заменяет /ui-builder на /api. Go сохраняет конфигурации, React
принимает подтверждённый ответ. Создание, переименование, удаление и роутинг используют
[карту frontend](../mitoderm_fr/src/app/config/README.md). Остальные потребители ещё
требуют аудита путей. Не перемещать реальные конфигурации только изменением карты.
Существующий откат нескольких файлов не является транзакцией после аварии процесса.

Context Workspace предоставляет `GET /ui-builder/context-workspace/v1/tree`,
`/nodes/{nodeId}/children` и `/documents/{documentId}`. Все три маршрута проходят JWT Gateway.
Дерево соответствует реальным каталогам; owner, local/shared guideline и relatedComponents —
отдельные логические связи. Document API читает только проиндексированные `README.md`,
`AGENTS.md`, `GUIDELINE.md`, `GUIDELINES.md` и `*.context.md`. JSON используется сервисом
только как внутренняя конфигурация. Методы записи на этом этапе отсутствуют.

Результаты fake-тестов не доказывают работу живого OAuth или качество генерации модели.
Не включать обращения к модели в обычный набор тестов.

## Независимый видеосервис: план и первый этап

Видеоресурс имеет `assetId` и неизменяемую `revision`; привязки якорей остаются
в документе сцены. Файлы не входят в контейнер приложения и сборку frontend.
Временные подписанные URL не сохраняются в конфигурации компонента.

Порядок разработки:

1. **Основание (реализовано):** отдельный `cmd/videoservice`, версии ресурсов,
   потоковая загрузка оригинала, SHA-256, каталог метаданных, диапазоны байтов,
   тесты. Интерфейсы `ObjectStore` и `Catalog` независимы от поставщика.
2. **Подключение приложения:** backend проверяет пользователя и владельца ресурса,
   frontend сохраняет assetId/revision и получает manifest через API. Старые
   `./media/...` продолжают читаться; миграция файлов только явная. Текущий редактор
   ещё использует прежний endpoint — новый сервис не подключён автоматически.
3. **Обработка:** долговечные задания, повторы и идемпотентность; worker с ffprobe/ffmpeg
   или облачным кодировщиком создаёт короткие сегменты и кадры якорей. Только после
   публикации полного манифеста статус становится ready. Сейчас uploaded означает
   лишь сохранённый оригинал; длительность и декодируемость ещё не проверены.
4. **Проигрывание:** планировщик загрузки текущего интервала между якорями, ограниченный
   запас в направлении движения, отмена устаревших запросов, ожидание видео и превью.
5. **Платформы и эксплуатация:** S3 + CDN, общая БД, очередь и worker; затем проверенный
   альтернативный адаптер. Экспорт сцены учитывает внешние ресурсы.

Текущую основу можно запустить отдельно от manager:

```sh
# Переменные устанавливаются в окружении, .env автоматически не читается.
export VIDEO_DATA_DIR=/absolute/path/outside/frontend/video-data
export VIDEO_SERVICE_TOKEN='replace-with-a-random-secret-at-least-24-chars'
make video-run
```

Адрес по умолчанию `127.0.0.1:8091`; `VIDEO_LISTEN_ADDR` задаёт другой адрес.
`VIDEO_STORAGE_PROVIDER=local` — единственный реализованный адаптер. Неизвестная
платформа приводит к ошибке запуска, а не к незаметному сохранению на диск.
LocalObjects и LocalCatalog используют отдельные папки objects/catalog внутри
VIDEO_DATA_DIR. Это адаптеры разработки для одного процесса, не распределённая БД.
Данные переживают перезапуск; незавершённый файл не публикуется, ошибка каталога
удаляет уже загруженный оригинал. Для аварийного завершения процесса нужен будущий
сборщик осиротевших объектов. Префиксы объектов являются внутренними ключами;
JSON ответа не раскрывает путь на диске и секреты провайдера.

API требует `Authorization: Bearer <VIDEO_SERVICE_TOKEN>`:

- `POST /v1/assets`: тело — MP4/WebM, лимит оригинала 1 ГиБ; ответ 201 с assetId/revision.
- `GET /v1/assets/{assetId}/revisions/{revision}`: метаданные версии.
- `GET` / `HEAD /v1/assets/{assetId}/revisions/{revision}/original`: оригинал,
  поддержка одиночного Range, 206/416 и ETag. Это базовая доставка оригинала,
  ещё не сегментная подгрузка. Частные ответы не предназначены для публичного CDN.
- `GET /healthz`: доступность процесса без токена; readiness хранилища — будущий этап.

Токен видеосервиса остаётся на backend, не передаётся в браузер. В production нужны
TLS/service identity, проверка пользователя в backend и отдельный механизм выдачи
ссылок для доставки. Сервис не импортирует auth/workspace менеджера и может
разворачиваться независимо; инфраструктура AWS в этом этапе не создаётся.

### Смена платформы

ObjectStore задаёт Put/OpenRange/Delete, Catalog — Create/Get. S3-адаптер переводит
ключи в объекты и Range GET, DB-адаптер обеспечивает атомарность метаданных между
репликами. Доставка через CDN и выдача временных ссылок — отдельный будущий контракт;
не включать URL конкретного CDN в идентичность ресурса. Миграция провайдера должна
переносить байты и сохранять ключи либо иметь таблицу соответствий.

Для AWS планируются S3, CloudFront, общая БД, очередь и независимые workers. При
нескольких AZ реплики API используют общие данные; локальный каталог не тиражируется.
Для нескольких регионов отдельно определяются репликация, владелец записи и failover.
Видеосервис может собираться из этого Go-модуля отдельным бинарником/образом; код
и deployment-unit не обязаны иметь отдельный репозиторий.

Telegram пока рассматривается как возможный адаптер/архив, не обещанный CDN.
[Bot API](https://core.telegram.org/bots/api#getfile) имеет ограничения размеров и
ссылки с токеном бота; такие ссылки нельзя отдавать frontend. До реализации нужны
проверки чтения диапазонов, параллельных запросов, скорости, доступности и политики
хранения. Если понадобится шлюз с кэшем, его стоимость учитывается отдельно.
Не считать цену и «безлимитность» гарантированными свойствами общего интерфейса.

## Проверка и чтение кода

Из каталога сервиса:

```sh
go test ./...
go test -race ./...
go vet ./...
go run ./cmd/checkdocs
make docs
```

Makefile содержит команды сборки и запуска. `make docs` устанавливает pkgsite при
необходимости и обслуживает HTML на localhost:6060 до Ctrl+C; это не статический экспорт.
Экспортируемые Go-объявления снабжать doc-комментариями, сложные шаги пояснять в коде.
Проверять изменённый пакет и его потребителей; изменения API сопровождать frontend-тестами.

Проверка документации: `make docs-check`; обновление только блоков навигации:
`make docs-nav`. Команда checkdocs ищет корень репозитория от рабочей папки.
Обычная проверка не меняет файлы и возвращает ненулевой код при ошибках ссылок/навигации.

<!-- docs-nav:start -->
[Родительский раздел](../README.md)

Дочерние документы:

- [docs/figma-make-transfer-plan.md](docs/figma-make-transfer-plan.md)
- [internal/componentareas/README.md](internal/componentareas/README.md)
- [internal/figma/README.md](internal/figma/README.md)
- [internal/figmatransfer/capture/README.md](internal/figmatransfer/capture/README.md)
- [internal/images/README.md](internal/images/README.md)
- [internal/promptcontext/README.md](internal/promptcontext/README.md)
<!-- docs-nav:end -->
