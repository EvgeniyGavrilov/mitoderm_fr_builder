# Запускать из каталога сервиса или через make -C mitoderm_fr_sr <цель>.
.DEFAULT_GOAL := help
GO ?= go
TOOLS_BIN := $(CURDIR)/.tools/bin
PKGSITE := $(TOOLS_BIN)/pkgsite
DOCS_ADDR ?= localhost:6060

.PHONY: help run test vet build fmt docs-install docs
help:
	@printf '%s\n' 'make run          — запустить Go API на localhost:8080' 'make test         — тесты с проверкой гонок (без модели)' 'make vet          — статический анализ' 'make build        — собрать bin/manager' 'make fmt          — форматировать Go' 'make docs-install — установить/обновить pkgsite@latest в .tools/bin' 'make docs         — HTML-документация на http://$(DOCS_ADDR)' 'Путь к Codex: CODEX_BIN=/absolute/path/codex make run'

run:
	$(GO) run ./manager

test:
	$(GO) test -race ./...

vet:
	$(GO) vet ./...

build:
	$(GO) build -o bin/manager ./manager

fmt:
	$(GO) fmt ./...

# Инструмент установлен отдельно от зависимостей приложения и не требует PATH.
docs-install:
	GOBIN="$(TOOLS_BIN)" $(GO) install golang.org/x/pkgsite/cmd/pkgsite@latest

# Pkgsite обслуживает HTML по HTTP, а не экспортирует статический каталог HTML.
# Первый запуск устанавливает инструмент. Обновление — make docs-install.
$(PKGSITE):
	$(MAKE) docs-install

docs: $(PKGSITE)
	"$(PKGSITE)" -http="$(DOCS_ADDR)" .
