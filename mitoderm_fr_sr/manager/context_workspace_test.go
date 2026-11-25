package main

import (
	"encoding/json"
	"mitoderm.local/service/internal/auth"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestContextWorkspaceRouteRequiresJWTBeforeProxy(t *testing.T) {
	backendAuthorization := make(chan string, 1)
	backend := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/tree" {
			t.Errorf("backend path = %q", r.URL.Path)
		}
		backendAuthorization <- r.Header.Get("Authorization")
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"nodes":[]}`))
	}))
	defer backend.Close()
	const internalToken = "context-internal-token-12345"
	t.Setenv("CONTEXT_WORKSPACE_URL", backend.URL)
	t.Setenv("CONTEXT_WORKSPACE_TOKEN", internalToken)
	proxy, err := newContextWorkspaceProxy()
	if err != nil {
		t.Fatal(err)
	}
	users, err := auth.NewLocalUsers()
	if err != nil {
		t.Fatal(err)
	}
	authorization, err := auth.New(users)
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	authorization.Register(mux)
	mux.Handle("/api/context-workspace/", localAgentOnly(authorization.RequireEditor(proxy)))
	unauthorized := httptest.NewRecorder()
	mux.ServeHTTP(unauthorized, httptest.NewRequest("GET", "http://localhost/api/context-workspace/v1/tree", nil))
	if unauthorized.Code != 401 {
		t.Fatalf("unauthenticated status = %d", unauthorized.Code)
	}
	select {
	case value := <-backendAuthorization:
		t.Fatalf("unauthenticated request reached backend with %q", value)
	default:
	}
	login := httptest.NewRecorder()
	mux.ServeHTTP(login, httptest.NewRequest("POST", "http://localhost/api/auth/login", strings.NewReader(`{"login":"editor","password":"editor-local-123"}`)))
	if login.Code != 200 {
		t.Fatalf("login: %d %s", login.Code, login.Body.String())
	}
	var credentials struct {
		Token string `json:"token"`
	}
	if err = json.Unmarshal(login.Body.Bytes(), &credentials); err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest("GET", "http://localhost/api/context-workspace/v1/tree", nil)
	request.Header.Set("Authorization", "Bearer "+credentials.Token)
	authorized := httptest.NewRecorder()
	mux.ServeHTTP(authorized, request)
	if authorized.Code != 200 {
		t.Fatalf("authorized status = %d: %s", authorized.Code, authorized.Body.String())
	}
	if value := <-backendAuthorization; value != "Bearer "+internalToken {
		t.Fatalf("backend authorization = %q", value)
	}
}
