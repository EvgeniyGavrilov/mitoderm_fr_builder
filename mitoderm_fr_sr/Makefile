# Запускать из каталога сервиса или через make -C mitoderm_fr_sr <цель>.
.DEFAULT_GOAL := help
# Локальный Codex из расширения VS Code. После обновления расширения путь может измениться.
# Другой путь можно указать при запуске: make dev CODEX_BIN="/path/to/codex".
CODEX_BIN ?= /Users/evgeniy_gavrilov/.vscode/extensions/openai.chatgpt-26.917.62051-darwin-arm64/bin/macos-aarch64/codex
export CODEX_BIN
.PHONY: help dev frontend install run test vet build fmt docs-install docs
help:
	@printf '%s\n' 'make dev          — Go API + frontend, Ctrl+C останавливает оба' 'make frontend     — только frontend (dev:versions)' 'make install      — npm ci для frontend' 'make run          — запустить Go API на localhost:8080' 'make test         — тесты с проверкой гонок (без модели)' 'make vet          — статический анализ' 'make build        — собрать bin/manager' 'make fmt          — форматировать Go' 'make docs-install — установить/обновить pkgsite@latest в .tools/bin' 'make docs         — HTML-документация на http://localhost:6060' 'Путь к Codex: CODEX_BIN=/absolute/path/codex make run'

# Собираем Go перед запуском, чтобы управлять процессом сервера напрямую.
dev: build
	go build -o bin/dev ./cmd/dev
	./bin/dev

frontend:
	npm --prefix ../mitoderm_fr run dev:versions

install:
	npm --prefix ../mitoderm_fr ci

run:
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
