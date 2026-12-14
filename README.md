# Mitoderm: сайт и локальный редактор

Один репозиторий: React/Vite frontend в `mitoderm_fr`, Go API в `mitoderm_fr_sr`,
отдельная установка Codex в `agents`. Исходники этих каталогов должны оставаться рядом.
Зависимости и команды сборки у приложений отдельные.

## Запуск из корня

Нужны Node.js/npm, Git и Go версии из [go.mod](mitoderm_fr_sr/go.mod).

```sh
make -C mitoderm_fr_sr install
make -C mitoderm_fr_sr dev
```

`dev` устанавливает CLI по lock-файлу, собирает Go Gateway, отдельные Context Workspace
и Figma Transfer и Go-программу запуска, затем запускает все сервисы и frontend
`dev:versions`. Ctrl+C или завершение одного процесса останавливает связку. Адрес Vite —
в терминале. Чужие процессы автоматически не завершаются; `kill-port` — отдельная команда.
Для параллельного запуска: `make -C mitoderm_fr_sr dev PORT=18080 CONTEXT_PORT=18092 FIGMA_TRANSFER_PORT=18093`.

Production на `https://www.mitoderm.com/` публикуется одной командой:
`./scripts/deploy-vercel.sh`. Она подготавливает актуальный `client`, запускает проверки
и только затем выполняет деплой. Предварительная проверка без публикации:
`./scripts/deploy-vercel.sh --check`. Полное описание — в
[инструкции по деплою](scripts/DEPLOY_VERCEL.md).

Раздельно: `make -C mitoderm_fr_sr run` и `make -C mitoderm_fr_sr frontend` запускают
Gateway и frontend. `context-run` запускает Context Workspace отдельно и требует
`CONTEXT_WORKSPACE_TOKEN`; для совместной работы Gateway и сервисов используйте `dev`.
Figma Transfer отдельно запускает `figma-transfer-run`; ему нужны `FIGMA_TRANSFER_DATA_DIR`
вне frontend и `FIGMA_TRANSFER_TOKEN` минимум из 24 символов. Только публичный сайт:
`npm --prefix mitoderm_fr run dev`; Go для просмотра не нужен. Makefile — удобная оболочка
команд, а не зависимость исполняемого Go-файла.

`make -C mitoderm_fr_sr collect-components` обновляет список используемых версий в
`components-required.json` и запускает prepare.go каждого компонента из списка. Только эти
версии копируются в `mitoderm_fr/client` с сохранением структуры каталогов.
`make -C mitoderm_fr_sr prepare-app` сначала заново копирует приложение без зависимостей
и каталогов управляемых компонентов, сохраняя общие registry/moduleStore/ui, а затем
выполняет то же копирование актуальных компонентов и их прямых зависимостей.
Каталог `mitoderm_fr/client` можно использовать как контекст Docker: `package-lock.json`
находится внутри, а `npm --prefix client run build` создаёт production-файлы в `client/dist`.

В авторизованном редакторе откройте чат Codex → вкладку **Figma Make**. Она принимает
ZIP или папку и показывает файлы, исходники и замечания. Импорт хранится отдельно
в `agent-data/figma-transfer`. Основной preview — HTML-снимок элемента работающего
приложения: URL автоматически подставляется из зарегистрированной привязки с тем же
`sourceRevision`; если её нет, поле остаётся пустым для ручного ввода. После выбора
страницы задайте CSS-селектор. BrowserCapture сохранит DOM, computed styles, ресурсы и контрольный PNG,
а интерфейс покажет автономный HTML в iframe без scripts и внешней сети. Снимок имеет
стабильные `snapshotId/revision` и передаёт их в DnD payload. Автоматический запуск
исходного runtime и создание новой версии по drop ещё не подключены.
Дополнительный TSX/JSX preview сохранён: выберите экспорт, задайте props и изображение,
затем нажмите «Открыть preview». Он не заменяет основной HTML capture.

## Как связаны приложения

Браузер → Vite `/ui-builder/*` → Go Gateway `/api/*` на localhost:8080.
Прокси определён в [vite.config.ts](mitoderm_fr/vite.config.ts), в production dist его нет.
Gateway проверяет JWT редактора; запросы `/api/context-workspace/*` и
`/api/figma-transfer/*` проксируются в независимые процессы на loopback с внутренним
токеном вместо пользовательского JWT. Go сохраняет файлы frontend; Vite подхватывает
изменения через HMR. Go запускает Codex app-server и общается по JSONL; браузер работает
через HTTP API Go.

Ctrl+E запрашивает права редактирования. Локальный тестовый вход:
`editor` / `editor-local-123`. Это данные имитации БД, не production-аккаунт.
Вход OpenAI выполняется отдельно в чате; см. [agents](agents/README.md).

## Разделение ответственности

- Go: ID, копирование шаблонов, назначения, переименование, удаление и конфигурации.
- Агент: содержимое порученной реализации. Не поручать ему файловые операции управления.
- React: отображение и команды API; постоянные изменения подтверждаются сервером.
- Ограничения этого разделения и ещё не подключённые контракты описаны в
  [карте конфигураций](mitoderm_fr/src/app/config/README.md). Не выдавать план за runtime.

## Проверки

```sh
go -C mitoderm_fr_sr run ./cmd/checkdocs
npm --prefix mitoderm_fr test
npm --prefix mitoderm_fr run build
go -C mitoderm_fr_sr test ./...
go -C mitoderm_fr_sr vet ./...
```

Команды задают порядок проверки, а не утверждение, что вся рабочая копия уже проверена.
Vite build не заменяет отдельную проверку TypeScript. Изменения поведения сначала
покрывать тестами; не ослаблять их ради прохождения сборки.

## Документация

Этот файл содержит общий запуск и границы проекта. Общее про frontend — в его README,
про Go — в README сервиса; правила компонентов, страниц и редактора находятся в корнях
соответствующих разделов. Локальный GUIDELINE хранит только особенности своей сущности.
Истины о текущем API, версиях пакетов и значениях по умолчанию — в коде и lock-файлах,
а не в скопированных таблицах документации.

Каждый Markdown имеет блок навигации с родителем и прямыми дочерними документами.
После добавления/удаления документа выполнить `go -C mitoderm_fr_sr run ./cmd/checkdocs --write-navigation`,
затем проверку без флага. Скрипт проверяет локальные пути ссылок и двустороннюю иерархию;
якоря заголовков и внешние URL не проверяет. Зависимости, сборка и приватный runtime исключены.

## Ограничения размещения

Текущий редактор рассчитан на локальный сценарий. Есть JWT и персональные профили,
но нет общей постоянной истории чатов, распределённой блокировки файлов или изоляции
каждой задачи в worktree. Несколько серверов с общей рабочей папкой не поддерживаются.
Docker/Compose-конфигурации сейчас в корне нет. Сборка сайта сама по себе не развёртывает
редактор. Секреты, agent-data, node_modules и временный контекст не коммитить.

<!-- docs-nav:start -->
Дочерние документы:

- [agents/README.md](agents/README.md)
- [cloud/workspace/README.md](cloud/workspace/README.md)
- [mitoderm_fr/README.md](mitoderm_fr/README.md)
- [mitoderm_fr_sr/README.md](mitoderm_fr_sr/README.md)
- [scripts/DEPLOY_VERCEL.md](scripts/DEPLOY_VERCEL.md)
<!-- docs-nav:end -->
