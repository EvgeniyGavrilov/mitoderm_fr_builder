# Запускать из каталога сервиса или через make -C mitoderm_fr_sr <цель>.
.DEFAULT_GOAL := help
# Отдельная установка агента рядом с frontend и backend.
CODEX_BIN ?= $(abspath ../agents/node_modules/.bin/codex)
PORT ?= 8080
export CODEX_BIN
.PHONY: agents-install help dev frontend install run test vet build fmt docs-install docs kill-port
.PHONY: check docs-check docs-nav

# Общая проверка: документация, статический анализ и Go-тесты.
check: docs-check vet test

# Проверка Markdown без Python; docs-nav меняет только навигационные блоки.
docs-check:
	go run ./cmd/checkdocs

docs-nav:
	go run ./cmd/checkdocs --write-navigation
help:
	@printf '%s\n' 'make check        — документация, статический анализ и Go-тесты' 'make docs-check   — проверить ссылки и навигацию Markdown' 'make docs-nav     — обновить навигацию Markdown'
	@printf '%s\n' 'make dev          — Go API + frontend, Ctrl+C останавливает оба' 'make frontend     — только frontend (dev:versions)' 'make install      — npm ci для frontend' 'make run          — Go API + frontend на localhost:8080' 'make test         — тесты с проверкой гонок (без модели)' 'make vet          — статический анализ' 'make build        — собрать bin/manager' 'make fmt          — форматировать Go' 'make docs-install — установить/обновить pkgsite@latest в .tools/bin' 'make docs         — HTML-документация на http://localhost:6060' 'Путь к Codex: CODEX_BIN=/absolute/path/codex make run' 'make kill-port    — остановить процессы, занявшие порт 8080'

kill-port:
	@pids=$$(lsof -ti tcp:$(PORT) 2>/dev/null || true); \
	if [ -n "$$pids" ]; then \
		echo "Stopping processes on port $(PORT): $$pids"; \
		kill $$pids 2>/dev/null || true; \
	fi

# Собираем Go перед запуском, чтобы управлять процессом сервера напрямую.
dev: agents-install build kill-port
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

build:
	go build -o bin/manager ./manager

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
