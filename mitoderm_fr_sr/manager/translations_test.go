package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"mitoderm.local/service/internal/auth"
)

func TestTranslationRouteKeepsEditorAndLocalAuthorization(t *testing.T) {
	users, err := auth.NewMemoryUsers("editor", "test-password-123")
	if err != nil {
		t.Fatal(err)
	}
	authorization, err := auth.New(users)
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	authorization.Register(mux)
	registerTranslationOverrides(mux, t.TempDir(), authorization)
	login := httptest.NewRecorder()
	mux.ServeHTTP(login, httptest.NewRequest(http.MethodPost, "http://localhost/api/auth/login", strings.NewReader(`{"login":"editor","password":"test-password-123"}`)))
	var session struct{ Token string }
	if json.Unmarshal(login.Body.Bytes(), &session) != nil || session.Token == "" {
		t.Fatal(login.Body.String())
	}
	call := func(token, origin string) *httptest.ResponseRecorder {
		body := `{"id":"[\"title\",\"Title\",\"Название\",\"כותרת\"]","expected":null,"translation":{"en":"Title","ru":"Название","he":"כותרת"}}`
		request := httptest.NewRequest(http.MethodPatch, "http://localhost/api/translations", strings.NewReader(body))
		if token != "" {
			request.Header.Set("Authorization", "Bearer "+token)
		}
		if origin != "" {
			request.Header.Set("Origin", origin)
		}
		response := httptest.NewRecorder()
		mux.ServeHTTP(response, request)
		return response
	}
	if response := call("", ""); response.Code != http.StatusUnauthorized {
		t.Fatalf("anonymous: %d", response.Code)
	}
	if response := call(session.Token, "https://external.example"); response.Code != http.StatusForbidden {
		t.Fatalf("external origin: %d", response.Code)
	}
	if response := call(session.Token, "http://localhost:5173"); response.Code != http.StatusOK {
		t.Fatalf("editor: %d %s", response.Code, response.Body.String())
	}
}
