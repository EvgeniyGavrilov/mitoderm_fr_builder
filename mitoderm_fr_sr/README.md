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
Порт можно изменить: `make -C mitoderm_fr_sr docs DOCS_ADDR=localhost:6061`.
Pkgsite работает до Ctrl+C и не экспортирует статический HTML-каталог.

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
