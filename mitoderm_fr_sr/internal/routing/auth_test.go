package routing

import (
	"encoding/json"
	"mitoderm.local/service/internal/auth"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestRequiresEditorJWT(t *testing.T) {
	h, _ := setup(t)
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
	mux.Handle("/api/routes", authorization.RequireEditor(h))
	for _, method := range []string{"GET", "PATCH", "POST"} {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest(method, "/api/routes", strings.NewReader("{}")))
		if w.Code != 401 {
			t.Fatal(method, w.Code)
		}
	}
	login := httptest.NewRecorder()
	mux.ServeHTTP(login, httptest.NewRequest("POST", "/api/auth/login", strings.NewReader(`{"login":"editor","password":"test-password-123"}`)))
	var session struct{ Token string }
	json.Unmarshal(login.Body.Bytes(), &session)
	r := httptest.NewRequest("GET", "/api/routes", nil)
	r.Header.Set("Authorization", "Bearer "+session.Token)
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, r)
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
}
