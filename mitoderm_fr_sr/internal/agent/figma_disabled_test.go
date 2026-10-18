package agent

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

// Архивная интеграция не должна оставлять доступные HTTP-операции.
func TestFigmaRoutesAreDisabled(t *testing.T) {
	s := New(t.TempDir(), "unused-codex")
	mux := http.NewServeMux()
	s.Register(mux)
	for _, path := range []string{"sources", "sources/login", "sources/logout", "connections", "login", "logout"} {
		for _, method := range []string{"GET", "POST"} {
			w := httptest.NewRecorder()
			mux.ServeHTTP(w, httptest.NewRequest(method, "/api/agent/figma/"+path, nil))
			if w.Code != 404 {
				t.Fatalf("%s %s: %d", method, path, w.Code)
			}
		}
	}
	if s.client != nil {
		t.Fatal("disabled integration started Codex")
	}
}
