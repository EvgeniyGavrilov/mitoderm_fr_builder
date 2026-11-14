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
	handler := localAgentOnly(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(204) }))
	for _, tc := range []struct {
		host, origin string
		status       int
	}{
		{"localhost:8080", "http://localhost:5173", 204},
		{"localhost:8080", "https://evil.example", 403},
		{"evil.example:8080", "", 403},
		{"localhost:8080", "", 204},
	} {
		r := httptest.NewRequest("POST", "http://"+tc.host+"/api/scene/video", nil)
		r.Header.Set("Origin", tc.origin)
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		if w.Code != tc.status {
			t.Fatalf("%+v: %d", tc, w.Code)
		}
	}
}

func TestAgentJSONBoundary(t *testing.T) {
	handler := requiredJSON(localAgentOnly(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(204) })))
	for _, tc := range []struct {
		content string
		status  int
	}{
		{"application/json", 204},
		{"application/octet-stream", 415},
		{"text/plain", 415},
	} {
		r := httptest.NewRequest("POST", "http://localhost:8080/api/agent/connect", nil)
		r.Header.Set("Content-Type", tc.content)
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		if w.Code != tc.status {
			t.Fatalf("%+v: %d", tc, w.Code)
		}
	}
}
