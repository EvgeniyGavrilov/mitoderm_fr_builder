package figmatransfer

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
)

const testToken = "figma-transfer-token-1234"

func testService(t *testing.T) *Service {
	t.Helper()
	service, err := NewService(filepath.Join(t.TempDir(), "data"), t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	return service
}

func TestServiceValidatesIndependentDirectories(t *testing.T) {
	frontend := t.TempDir()
	data := filepath.Join(t.TempDir(), "data")
	service, err := NewService(data, frontend)
	if err != nil {
		t.Fatal(err)
	}
	if service == nil {
		t.Fatal("service is nil")
	}
	for _, test := range []struct{ name, data, frontend string }{
		{"missing data", "", frontend},
		{"missing frontend", data, ""},
		{"relative data", "relative", frontend},
		{"relative frontend", data, "relative"},
		{"missing frontend directory", data, filepath.Join(frontend, "missing")},
		{"same directory", frontend, frontend},
		{"inside frontend", filepath.Join(frontend, "data"), frontend},
	} {
		t.Run(test.name, func(t *testing.T) {
			if _, err := NewService(test.data, test.frontend); err == nil {
				t.Fatal("invalid service directories were accepted")
			}
		})
	}
}

func TestHTTPHealthAndInternalBoundary(t *testing.T) {
	service := testService(t)
	if _, err := NewHandler(nil, testToken); err == nil {
		t.Fatal("nil service was accepted")
	}
	if _, err := NewHandler(service, "short"); err == nil {
		t.Fatal("short token was accepted")
	}
	handler, err := NewHandler(service, testToken)
	if err != nil {
		t.Fatal(err)
	}
	response := request(handler, "/healthz", "")
	if response.Code != http.StatusOK || response.Header().Get("Cache-Control") != "no-store" || response.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Fatalf("health response: %d %+v", response.Code, response.Header())
	}
	var health map[string]string
	if err := json.Unmarshal(response.Body.Bytes(), &health); err != nil || health["status"] != "ok" {
		t.Fatalf("health body: %s, %v", response.Body.String(), err)
	}
	for _, token := range []string{"", "wrong-token-wrong-token-wrong"} {
		response = request(handler, "/v1/imports", token)
		if response.Code != http.StatusUnauthorized {
			t.Fatalf("token %q: %d %s", token, response.Code, response.Body.String())
		}
		var problem ErrorResponse
		if err := json.Unmarshal(response.Body.Bytes(), &problem); err != nil || problem.Error.Code != "unauthorized" {
			t.Fatalf("unauthorized body: %s, %v", response.Body.String(), err)
		}
	}
	if response = request(handler, "/v1/not-implemented", testToken); response.Code != http.StatusNotFound {
		t.Fatalf("authenticated unimplemented route: %d", response.Code)
	}
}

func request(handler http.Handler, path, token string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodGet, path, nil)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, req)
	return response
}
