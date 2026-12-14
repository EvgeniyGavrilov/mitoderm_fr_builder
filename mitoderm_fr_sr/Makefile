# Запускать из каталога сервиса или через make -C mitoderm_fr_sr <цель>.
.DEFAULT_GOAL := help
# Отдельная установка агента рядом с frontend и backend.
CODEX_BIN ?= $(abspath ../agents/node_modules/.bin/codex)
PORT ?= 8080
CONTEXT_PORT ?= 8092
FIGMA_TRANSFER_PORT ?= 8093
export CODEX_BIN PORT CONTEXT_PORT FIGMA_TRANSFER_PORT
.PHONY: agents-install help dev frontend install run test vet build manager-build context-build context-run fmt docs-install docs kill-port
.PHONY: check docs-check docs-nav figma-transfer-build figma-transfer-run
.PHONY: figma-preview-test
.PHONY: figma-capture-test collect-components prepare-app

# Stage 0 browser experiment. Uses installed Chrome (or CHROME_BIN); no npm install.
figma-capture-test:
	node --test internal/figmatransfer/capture/capture.browser.test.mjs

# Uses the existing frontend esbuild/React installation; never installs archive packages.
figma-preview-test:
	node --test internal/figmatransfer/preview/worker.test.mjs

# Общая проверка: документация, статический анализ и Go-тесты.
check: docs-check vet test

# Проверка Markdown без Python; docs-nav меняет только навигационные блоки.
docs-check:
	go run ./cmd/checkdocs

docs-nav:
	go run ./cmd/checkdocs --write-navigation
help:
	@printf '%s\n' 'make check        — документация, статический анализ и Go-тесты' 'make docs-check   — проверить ссылки и навигацию Markdown' 'make docs-nav     — обновить навигацию Markdown'
	@printf '%s\n' 'Параллельный запуск: make dev PORT=18080 CONTEXT_PORT=18092 FIGMA_TRANSFER_PORT=18093' 'dev не останавливает чужие процессы; kill-port вызывается отдельно и использует выбранные порты.'
	@printf '%s\n' 'make dev          — Gateway + Context Workspace + Figma Transfer + frontend, Ctrl+C останавливает связку' 'make frontend     — только frontend (dev:versions)' 'make install      — npm ci для frontend' 'make run          — только Go Gateway на localhost:8080' 'make context-run  — только Context Workspace (нужен CONTEXT_WORKSPACE_TOKEN)' 'make figma-transfer-run — только Figma Transfer (нужны FIGMA_TRANSFER_DATA_DIR и FIGMA_TRANSFER_TOKEN)' 'make test         — тесты с проверкой гонок (без модели)' 'make vet          — статический анализ' 'make build        — собрать bin/manager, bin/contextworkspace и bin/figmatransfer' 'make fmt          — форматировать Go' 'make docs-install — установить/обновить pkgsite@latest в .tools/bin' 'make docs         — HTML-документация на http://localhost:6060' 'Путь к Codex: CODEX_BIN=/absolute/path/codex make run' 'make kill-port    — остановить процессы на портах 8080, 8092 и 8093'
	@printf '%s\n' 'make collect-components — обновить components-required.json и скопировать актуальные версии в client'
	@printf '%s\n' 'make prepare-app — заново скопировать приложение без зависимостей и добавить актуальные компоненты'

collect-components:
	go run ../mitoderm_fr/src/app/pages/collect-components.go

prepare-app:
	go run ../mitoderm_fr/src/app/prepare-app.go
	go run ../mitoderm_fr/src/app/pages/collect-components.go
	go run ./cmd/preparevercel

kill-port:
	@for port in $(PORT) $(CONTEXT_PORT) $(FIGMA_TRANSFER_PORT); do \
		pids=$$(lsof -ti tcp:$$port 2>/dev/null || true); \
		if [ -n "$$pids" ]; then \
			echo "Stopping processes on port $$port: $$pids"; \
			kill $$pids 2>/dev/null || true; \
		fi; \
	done

# Собираем Go перед запуском, чтобы управлять процессом сервера напрямую.
dev: agents-install build
	go build -o bin/dev ./cmd/dev
	./bin/dev

frontend:
	npm --prefix ../mitoderm_fr run dev:versions

install:
	npm --prefix ../mitoderm_fr ci

run: agents-install
	go run ./manager

test:
	go test -race ./...

vet:
	go vet ./...

build: manager-build context-build figma-transfer-build

manager-build:
	go build -o bin/manager ./manager

context-build:
	go build -o bin/contextworkspace ./cmd/contextworkspace

context-run:
	@if [ -z "$$CONTEXT_WORKSPACE_TOKEN" ]; then echo 'Задайте CONTEXT_WORKSPACE_TOKEN (минимум 24 символа)'; exit 1; fi
	MITODERM_APP_ROOT="$(abspath ..)" go run ./cmd/contextworkspace

figma-transfer-build:
	go build -o bin/figmatransfer ./cmd/figmatransfer

figma-transfer-run:
	@if [ -z "$$FIGMA_TRANSFER_DATA_DIR" ] || [ -z "$$FIGMA_TRANSFER_TOKEN" ]; then echo 'Задайте FIGMA_TRANSFER_DATA_DIR вне frontend и FIGMA_TRANSFER_TOKEN (минимум 24 символа)'; exit 1; fi
	MITODERM_FRONTEND_DIR="$${MITODERM_FRONTEND_DIR:-$(abspath ../mitoderm_fr)}" go run ./cmd/figmatransfer

fmt:
	go fmt ./...

# Инструмент установлен отдельно от зависимостей приложения и не требует PATH.
docs-install:
	GOBIN="$$PWD/.tools/bin" go install golang.org/x/pkgsite/cmd/pkgsite@latest

# Pkgsite обслуживает HTML по HTTP, а не экспортирует статический каталог HTML.
# Первый запуск устанавливает инструмент. Обновление — make docs-install.
.tools/bin/pkgsite:
	make docs-install

docs: .tools/bin/pkgsite
	".tools/bin/pkgsite" -http="localhost:6060" .


# Lock-файл фиксирует версию CLI; расширение VS Code не используется.
agents-install: ../agents/node_modules/.package-lock.json

../agents/node_modules/.package-lock.json: ../agents/package.json ../agents/package-lock.json
	npm --prefix ../agents ci

.PHONY: video-run video-build
video-run:
	go run ./cmd/videoservice

video-build:
	go build -o bin/videoservice ./cmd/videoservice
