package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"mitoderm.local/service/internal/auth"
	"mitoderm.local/service/internal/componentareas"
)

type areaUsers struct {
	auth.UserStore
	denied bool
}

func (s *areaUsers) Find(login string) (auth.User, bool) {
	user, ok := s.UserStore.Find(login)
	if s.denied {
		user.CanEdit = false
	}
	return user, ok
}

func TestComponentAreaRoutesKeepEditorAndLocalAuthorization(t *testing.T) {
	root := t.TempDir()
	config, err := os.ReadFile("../../mitoderm_fr/src/app/config/project.json")
	if err != nil {
		t.Fatal(err)
	}
	for name, data := range map[string][]byte{"src/app/config/project.json": config, "src/app/components/Example/identity.json": []byte(`{"id":"Example","kind":"component"}`), "src/app/components/Example/v1/version.json": []byte(`{"schemaVersion":1,"version":"v1","entry":"Component.tsx"}`)} {
		file := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(file), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, data, 0644); err != nil {
			t.Fatal(err)
		}
	}
	memory, err := auth.NewMemoryUsers("editor", "test-password-123")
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
	registerComponentAreas(mux, root, authorization)
	login := httptest.NewRecorder()
	mux.ServeHTTP(login, httptest.NewRequest("POST", "http://localhost/api/auth/login", strings.NewReader(`{"login":"editor","password":"test-password-123"}`)))
	var session struct{ Token string }
	if json.Unmarshal(login.Body.Bytes(), &session) != nil || session.Token == "" {
		t.Fatal(login.Body.String())
	}
	call := func(method, route, body, token, origin string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "http://localhost/api/components/"+route, strings.NewReader(body))
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
		}
		if origin != "" {
			r.Header.Set("Origin", origin)
		}
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, r)
		return w
	}
	for _, route := range []string{"areas", "link-areas"} {
		for _, method := range []string{"GET", "PATCH"} {
			for _, token := range []string{"", "invalid"} {
				if w := call(method, route, `{}`, token, ""); w.Code != 401 {
					t.Fatal(route, method, w.Code)
				}
			}
			if w := call(method, route, `{}`, session.Token, "https://external.example"); w.Code != 403 {
				t.Fatal("external origin accepted", w.Code)
			}
			users.denied = true
			if w := call(method, route, `{}`, session.Token, ""); w.Code != 403 {
				t.Fatal("noneditor accepted", w.Code)
			}
			users.denied = false
		}
	}
	get := call("GET", "link-areas?componentId=Example&version=v1", "", session.Token, "")
	var layer componentareas.LayerResponse
	if get.Code != 200 || json.Unmarshal(get.Body.Bytes(), &layer) != nil {
		t.Fatal(get.Code, get.Body.String())
	}
	if get.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("cacheable layer")
	}
	payload, _ := json.Marshal(map[string]any{"componentId": "Example", "version": "v1", "expectedRevision": layer.Revision, "document": layer.Document})
	if w := call("PATCH", "link-areas", string(payload), session.Token, ""); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	if w := call("GET", "areas?componentId=Example&version=v1", "", session.Token, ""); w.Code != 200 {
		t.Fatal("legacy route lost", w.Code)
	}
}
