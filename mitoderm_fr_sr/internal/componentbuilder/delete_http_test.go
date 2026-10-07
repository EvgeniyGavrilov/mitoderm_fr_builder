package componentbuilder

import (
	"mitoderm.local/service/internal/auth"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestDeleteHTTP(t *testing.T) {
	root := deleteFixture(t)
	handler := NewHandler(root)
	users, _ := auth.NewMemoryUsers("test", "test-password-123")
	service, _ := auth.New(users)
	protected := service.RequireEditor(http.HandlerFunc(handler.DeleteHTTP))
	w := httptest.NewRecorder()
	protected.ServeHTTP(w, httptest.NewRequest("DELETE", "/", strings.NewReader(`{"componentId":"component_old"}`)))
	if w.Code != 401 {
		t.Fatal(w.Code)
	}
	for _, tt := range []struct {
		method, body string
		code         int
	}{
		{"POST", `{}`, 405}, {"DELETE", `{"componentId":"../bad"}`, 400},
		{"DELETE", `{"componentId":"component_old","path":"x"}`, 400},
		{"DELETE", `{"componentId":"component_old"}`, 200},
	} {
		w := httptest.NewRecorder()
		handler.DeleteHTTP(w, httptest.NewRequest(tt.method, "/", strings.NewReader(tt.body)))
		if w.Code != tt.code {
			t.Fatal(w.Code, w.Body.String())
		}
	}
}
