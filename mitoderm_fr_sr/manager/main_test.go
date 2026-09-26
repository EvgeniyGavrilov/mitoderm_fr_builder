package main

// Начинает список импортов. Импорты дают доступ к пакетам, но не запускают Codex.
import (
	// Импорт: HTTP-сервер, обработчики, запросы и коды статуса.
	"net/http"
	// Импорт: HTTP-запросы и запись ответов в памяти без реального сервера.
	"net/http/httptest"
	// Импорт: Средства Go для запуска тестов, ошибок, временных папок и очистки.
	"testing"
)

// TestAgentLocalBoundary — Проверяет пропуск локального JSON и отказ внешним/не-JSON запросам.
func TestAgentLocalBoundary(t *testing.T) {
	// Оборачивает тестовый обработчик 204 настоящим локальным middleware.
	handler := localAgentOnly(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(204) }))
	// Начинает табличный тест: описывает несколько входов и ожидаемые HTTP-коды.
	for _, tc := range []struct {
		// Входные заголовки для очередного тестового сценария безопасности.
		host, origin, content string
		// Ожидаемый код после прохождения middleware.
		status int
	}{
		// Тестовый набор Host/Origin/Content-Type с ожидаемым статусом 204.
		{"localhost:8080", "http://localhost:5173", "application/json", 204},
		// Тестовый набор Host/Origin/Content-Type с ожидаемым статусом 403.
		{"localhost:8080", "https://evil.example", "application/json", 403},
		// Тестовый набор Host/Origin/Content-Type с ожидаемым статусом 403.
		{"evil.example:8080", "", "application/json", 403},
		// Тестовый набор Host/Origin/Content-Type с ожидаемым статусом 415.
		{"localhost:8080", "", "text/plain", 415},
	} {
		// Формирует тестовый HTTP POST в памяти с указанным путём и телом; сеть и браузер не нужны.
		r := httptest.NewRequest("POST", "http://"+tc.host+"/api/agent/connect", nil)
		// Подставляет тестовый Origin страницы.
		r.Header.Set("Origin", tc.origin)
		// Подставляет Content-Type тестового POST.
		r.Header.Set("Content-Type", tc.content)
		// Создаёт in-memory HTTP-ответ: можно проверить статус и тело без открытия порта.
		w := httptest.NewRecorder()
		// Вызывает middleware с тестовыми заголовками.
		handler.ServeHTTP(w, r)
		// Сравнивает полученный HTTP-код с ожидаемым для данного сценария.
		if w.Code != tc.status {
			// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
			t.Fatalf("%+v: %d", tc, w.Code)
		}
	}
}
