package main

import (
	"encoding/json"
	"mitoderm.local/service/internal/auth"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestFigmaTransferProxyUnavailable(t *testing.T) {
	t.Setenv("FIGMA_TRANSFER_URL", "")
	t.Setenv("FIGMA_TRANSFER_TOKEN", "")
	handler, err := newFigmaTransferProxy()
	if err != nil {
		t.Fatal(err)
	}
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/api/figma-transfer/v1/imports", nil))
	if response.Code != http.StatusServiceUnavailable {
		t.Fatalf("unconfigured service: %d %s", response.Code, response.Body.String())
	}
}

func TestFigmaTransferProxyRejectsInvalidConfiguration(t *testing.T) {
	t.Setenv("FIGMA_TRANSFER_URL", "http://example.com")
	t.Setenv("FIGMA_TRANSFER_TOKEN", "figma-transfer-token-1234")
	if _, err := newFigmaTransferProxy(); err == nil {
		t.Fatal("external backend was accepted")
	}
}

func TestFigmaTransferRouteRequiresJWTBeforeProxy(t *testing.T) {
	backendAuthorization := make(chan string, 1)
	backend := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/imports/i_test/tree" {
			t.Errorf("backend path = %q", r.URL.Path)
		}
		backendAuthorization <- r.Header.Get("Authorization")
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"nodes":[]}`))
	}))
	defer backend.Close()
	const internalToken = "figma-internal-token-12345"
	t.Setenv("FIGMA_TRANSFER_URL", backend.URL)
	t.Setenv("FIGMA_TRANSFER_TOKEN", internalToken)
	proxy, err := newFigmaTransferProxy()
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
	mux.Handle("/api/figma-transfer/", localAgentOnly(authorization.RequireEditor(proxy)))
	unauthorized := httptest.NewRecorder()
	mux.ServeHTTP(unauthorized, httptest.NewRequest("GET", "http://localhost/api/figma-transfer/v1/imports/i_test/tree", nil))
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
	request := httptest.NewRequest("GET", "http://localhost/api/figma-transfer/v1/imports/i_test/tree", nil)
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
