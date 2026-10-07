package componentbuilder

import (
	"encoding/json"
	"mitoderm.local/service/internal/auth"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestRenameEndpoint(t *testing.T) {
	root := renameFixture(t)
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
	mux.Handle("/api/generated-components/rename", authorization.RequireEditor(http.HandlerFunc(NewHandler(root).RenameHTTP)))
	call := func(method, body, token string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "/api/generated-components/rename", strings.NewReader(body))
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
		}
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, r)
		return w
	}
	body := `{"componentId":"component_old","newName":"Benefits"}`
	for _, token := range []string{"", "invalid"} {
		if w := call("PATCH", body, token); w.Code != 401 {
			t.Fatal(w.Code)
		}
	}
	login := httptest.NewRecorder()
	mux.ServeHTTP(login, httptest.NewRequest("POST", "/api/auth/login", strings.NewReader(`{"login":"editor","password":"test-password-123"}`)))
	var session struct{ Token string }
	json.Unmarshal(login.Body.Bytes(), &session)
	if session.Token == "" {
		t.Fatal(login.Body.String())
	}
	for _, tt := range []struct {
		method, body string
		status       int
	}{
		{"GET", body, 405},
		{"PATCH", `{}`, 400},
		{"PATCH", `{"componentId":"../old","newName":"Benefits"}`, 400},
		{"PATCH", `{"componentId":"component_old","newName":"bad name"}`, 400},
		{"PATCH", body + " {}", 400},
		{"PATCH", `{"componentId":"component_old","newName":"Benefits","path":"/tmp"}`, 400},
		{"PATCH", `{"componentId":"component_old","newName":"Footer"}`, 409},
		{"PATCH", `{"componentId":"Missing","newName":"Benefits"}`, 404},
	} {
		w := call(tt.method, tt.body, session.Token)
		if w.Code != tt.status {
			t.Fatalf("%s: %d %s", tt.body, w.Code, w.Body.String())
		}
	}
	if _, err := os.Stat(filepath.Join(root, "src/app/generated/component_old")); err != nil {
		t.Fatal("refused requests changed directory", err)
	}
	w := call("PATCH", body, session.Token)
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	var response struct {
		ComponentID string `json:"componentId"`
	}
	if json.Unmarshal(w.Body.Bytes(), &response) != nil || response.ComponentID != "Benefits" {
		t.Fatal(w.Body.String())
	}
	if _, err := os.Stat(filepath.Join(root, "src/app/generated/Benefits")); err != nil {
		t.Fatal(err)
	}
}
