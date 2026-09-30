# Go-сервис Mitoderm

Общий запуск проекта: [корневой README](../README.md).

Пояснения для разработчика находятся непосредственно в Go-коде: комментарии
пакета — в `internal/agent/doc.go`, операции — рядом со строками реализации.
Построчные копии исходников в Markdown больше не ведутся.

Из общего корня:

```sh
make -C mitoderm_fr_sr help
make -C mitoderm_fr_sr run
make -C mitoderm_fr_sr test
make -C mitoderm_fr_sr docs
```

`docs` запускает локальный HTML-сайт pkgsite на http://localhost:6060.
Пакет агента: http://localhost:6060/mitoderm.local/service/internal/agent.
При первом запуске устанавливает `golang.org/x/pkgsite/cmd/pkgsite@latest`
в `.tools/bin`. Обновление: `make -C mitoderm_fr_sr docs-install`.
Инструмент не требует добавления в PATH и не входит в зависимости приложения.
Порт документации задан непосредственно в команде `docs` в Makefile.
Pkgsite работает до Ctrl+C и не экспортирует статический HTML-каталог.

## Запуск через Makefile с локальным Codex

Из общего корня репозитория:

```sh
# Один раз установить зависимости frontend
make -C mitoderm_fr_sr install

# Запустить Go API и frontend с редактором в одном терминале
CODEX_BIN="/absolute/path/to/codex" make -C mitoderm_fr_sr dev
```

Замените путь абсолютным путём к локальному исполняемому файлу Codex.
Добавлять его в PATH не требуется. Файл должен иметь право на выполнение.
Авторизацию выполняйте этим же бинарником до подключения чата:

```sh
"/absolute/path/to/codex" login
```

`dev` сначала собирает Go-сервис в `mitoderm_fr_sr/bin/manager`, затем запускает
API на localhost:8080 и Vite (адрес выводится в терминал). `CODEX_BIN` передаётся
сервису через окружение. Сам Codex запускается при подключении из чата.
Ctrl+C останавливает оба приложения; завершение одного также останавливает другое.
Запуском управляет Go-программа `mitoderm_fr_sr/cmd/dev/main.go` (macOS/Linux).
Makefile собирает её в `bin/dev`. Node.js и npm нужны только для frontend.
Он не устанавливает Codex и не загружает `.env` автоматически.

Раздельный запуск в двух терминалах:

```sh
CODEX_BIN="/absolute/path/to/codex" make -C mitoderm_fr_sr run
make -C mitoderm_fr_sr frontend
```

Без `CODEX_BIN` используется `codex` из PATH. Для frontend без редактора:
`npm --prefix mitoderm_fr run dev`.
Команда общего запуска frontend задана напрямую в `cmd/dev/main.go` сервиса;
Makefile не передаёт настройки npm или режима frontend.

## Инструкции для агента

- Сохранять локальный сценарий запуска: Go API на localhost:8080 и Vite proxy.
- CODEX_BIN и MITODERM_FRONTEND_DIR читать из окружения; .env автоматически не загружается.
- Авторизацию Codex выполняет CLI. Не добавлять ключи в frontend или исходники.
- Изменения протокола сопровождать тестами fake app-server; обычные тесты не должны вызывать модель.
- Комментировать код по-русски рядом с реализацией. Для exported-объявлений
  использовать Go doc comments, начинающиеся с имени объявления.
- Не создавать построчные Markdown-дубликаты кода. Обновлять документацию пакетов
  через doc.go; HTML для чтения предоставляет pkgsite.
- Проверять `make test`, `make vet`; при изменении HTTP-контракта также frontend-клиент.
- Это одна локальная беседа в памяти. Не выдавать текущую реализацию за
  многопользовательский сервер с постоянной историей и изоляцией проектов.
