package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"mitoderm.local/service/internal/auth"
	"mitoderm.local/service/internal/componentbuilder"
)

func navTestRoutes(t *testing.T, root string) (*http.ServeMux, *areaUsers) {
	t.Helper()
	memory, err := auth.NewMemoryUsers("test-editor", "test-password-123")
	if err != nil {
		t.Fatal(err)
	}
	users := &areaUsers{UserStore: memory}
	authorization, err := auth.New(users)
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	authorization.Register(mux)
	registerSceneNavTarget(mux, componentbuilder.NewHandler(root), authorization)
	return mux, users
}

func TestSceneNavRouteAuthorization(t *testing.T) {
	mux, users := navTestRoutes(t, t.TempDir())
	login := httptest.NewRecorder()
	mux.ServeHTTP(login, httptest.NewRequest("POST", "http://localhost/api/auth/login", strings.NewReader(`{"login":"test-editor","password":"test-password-123"}`)))
	var session struct{ Token string }
	if json.Unmarshal(login.Body.Bytes(), &session) != nil || session.Token == "" {
		t.Fatal(login.Body.String())
	}
	for _, method := range []string{"PATCH"} {
		for _, tc := range []struct {
			token, origin string
			denied        bool
			status        int
		}{
			{"", "", false, 401}, {"invalid", "", false, 401},
			{session.Token, "", true, 403}, {session.Token, "https://external.example", false, 403},
			{session.Token, "", false, 400}, // Authorized: reaches request validation.
		} {
			users.denied = tc.denied
			r := httptest.NewRequest(method, "http://localhost/api/components/placements/scene-nav-target", strings.NewReader(`{}`))
			r.Header.Set("Authorization", "Bearer "+tc.token)
			r.Header.Set("Origin", tc.origin)
			w := httptest.NewRecorder()
			mux.ServeHTTP(w, r)
			if w.Code != tc.status {
				t.Fatalf("%s: got %d want %d: %s", method, w.Code, tc.status, w.Body.String())
			}
		}
	}
}

// Invoked only by the frontend integration suite with a disposable workspace.
func TestSceneNavBrowserBridge(t *testing.T) {
	root := os.Getenv("MITODERM_SCENE_NAV_TEST_ROOT")
	if root == "" {
		t.Skip("integration helper")
	}
	mux, _ := navTestRoutes(t, root)
	server := httptest.NewServer(mux)
	defer server.Close()
	fmt.Println("SCENE_NAV_TEST_URL=" + server.URL)
	var buffer [1]byte
	_, _ = os.Stdin.Read(buffer[:])
}
