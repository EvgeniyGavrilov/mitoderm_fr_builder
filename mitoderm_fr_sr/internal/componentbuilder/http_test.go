package componentbuilder

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const listPath = "src/app/pages/Home/v1/Home/components-list.json"

func TestHTTPCreateAndRejectStale(t *testing.T) {
	root := t.TempDir()
	writeBuilderConfig(t, root, nil)
	for _, path := range []string{listPath, versionsPath, "src/app/components/.keep", "templates/component/index.ts"} {
		if err := os.MkdirAll(filepath.Dir(filepath.Join(root, path)), 0755); err != nil {
			t.Fatal(err)
		}
	}
	list := []byte(`[{"key":"trust"},{"key":"cta"}]`)
	os.WriteFile(filepath.Join(root, listPath), list, 0644)
	os.WriteFile(filepath.Join(root, versionsPath), []byte("{}"), 0644)
	os.WriteFile(filepath.Join(root, "templates/component/index.ts"), []byte("export const placeholder = true;"), 0644)
	h := NewHandler(root)
	body, _ := json.Marshal(Request{SourceFile: listPath, Label: "New", ExpectedRevision: Revision(list), Placement: Placement{AfterKey: pointer("trust"), BeforeKey: pointer("cta")}})
	send := func() *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("POST", "/api/component-builder", strings.NewReader(string(body))))
		return w
	}
	w := send()
	if w.Code != 201 {
		t.Fatal(w.Code, w.Body.String())
	}
	var result map[string]string
	json.Unmarshal(w.Body.Bytes(), &result)
	id := result["componentId"]
	if _, err := os.Stat(filepath.Join(root, "src/app/components", id, "identity.json")); err != nil {
		t.Fatal(err)
	}
	updated, _ := os.ReadFile(filepath.Join(root, listPath))
	var blocks []map[string]any
	json.Unmarshal(updated, &blocks)
	if len(blocks) != 3 || blocks[1]["key"] != id {
		t.Fatal(string(updated))
	}
	if w := send(); w.Code != 409 {
		t.Fatal("stale request accepted", w.Code)
	}
	directories, _ := os.ReadDir(filepath.Join(root, "src/app/components"))
	if len(directories) != 1 {
		t.Fatal("duplicate directory created")
	}
}

// Выбор цели не зависит от Home: даже компонент может содержать собственный список.
func TestHTTPTargetIsolation(t *testing.T) {
	for _, target := range []string{"src/app/pages/ProductDetail/v2/ProductDetail/components-list.json", "src/app/components/Layout/v3/content/components-list.json"} {
		t.Run(target, func(t *testing.T) {
			root := t.TempDir()
			writeBuilderConfig(t, root, nil)
			for name, content := range map[string]string{target: "[]", listPath: "[ ]", versionsPath: "{}", "templates/component/index.ts": "export const placeholder = true;", "src/app/components/.keep": ""} {
				if err := os.MkdirAll(filepath.Dir(filepath.Join(root, name)), 0755); err != nil {
					t.Fatal(err)
				}
				if err := os.WriteFile(filepath.Join(root, name), []byte(content), 0644); err != nil {
					t.Fatal(err)
				}
			}
			h := NewHandler(root)
			get := httptest.NewRecorder()
			h.ServeHTTP(get, httptest.NewRequest("GET", "/api/component-builder?sourceFile="+target, nil))
			if get.Code != 200 || !strings.Contains(get.Body.String(), Revision([]byte("[]"))) {
				t.Fatal(get.Code, get.Body.String())
			}
			body, _ := json.Marshal(Request{SourceFile: target, Label: "New", ExpectedRevision: Revision([]byte("[]"))})
			post := httptest.NewRecorder()
			h.ServeHTTP(post, httptest.NewRequest("POST", "/api/component-builder", strings.NewReader(string(body))))
			if post.Code != 201 {
				t.Fatal(post.Code, post.Body.String())
			}
			data, _ := os.ReadFile(filepath.Join(root, listPath))
			if string(data) != "[ ]" {
				t.Fatal("another list changed")
			}
			data, _ = os.ReadFile(filepath.Join(root, target))
			if !strings.Contains(string(data), "component_") {
				t.Fatal("target unchanged")
			}
		})
	}
}

func TestHTTPRejectsInvalidTargets(t *testing.T) {
	root := t.TempDir()
	writeBuilderConfig(t, root, nil)
	h := NewHandler(root)
	for _, target := range []string{"", "../components-list.json", "/src/app/pages/components-list.json", "src/app/pages/../components/X/components-list.json", "src/app/i18n/components-list.json", "src/app/pages/X/index.ts"} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", "/api/component-builder?sourceFile="+target, nil))
		if w.Code != 400 {
			t.Fatalf("%q: %d", target, w.Code)
		}
	}
}

func TestHTTPRejectsSymlinkTarget(t *testing.T) {
	root := t.TempDir()
	writeBuilderConfig(t, root, nil)
	target := "src/app/components/Layout/v1/components-list.json"
	if err := os.MkdirAll(filepath.Dir(filepath.Join(root, target)), 0755); err != nil {
		t.Fatal(err)
	}
	original := filepath.Join(root, "original.json")
	if err := os.WriteFile(original, []byte("[]"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(original, filepath.Join(root, target)); err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	NewHandler(root).ServeHTTP(w, httptest.NewRequest("GET", "/api/component-builder?sourceFile="+target, nil))
	if w.Code != 400 {
		t.Fatal(w.Code, w.Body.String())
	}
}

// Ошибка публикации списка не должна оставлять зарегистрированный компонент.
func TestCreateRollsBackSelectedTarget(t *testing.T) {
	root := t.TempDir()
	writeBuilderConfig(t, root, nil)
	target := "src/app/components/Layout/v2/components-list.json"
	for name, content := range map[string]string{target: "[]", versionsPath: "{}", "src/app/components/.keep": "", "templates/component/index.ts": "export const placeholder=true;"} {
		if err := os.MkdirAll(filepath.Dir(filepath.Join(root, name)), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(root, name), []byte(content), 0644); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.Mkdir(filepath.Join(root, target+".builder-tmp"), 0755); err != nil {
		t.Fatal(err)
	}
	body, _ := json.Marshal(Request{SourceFile: target, Label: "New", ExpectedRevision: Revision([]byte("[]"))})
	w := httptest.NewRecorder()
	NewHandler(root).ServeHTTP(w, httptest.NewRequest("POST", "/api/component-builder", strings.NewReader(string(body))))
	if w.Code != 500 {
		t.Fatal(w.Code, w.Body.String())
	}
	for name, want := range map[string]string{target: "[]", versionsPath: "{}"} {
		data, err := os.ReadFile(filepath.Join(root, name))
		if err != nil || string(data) != want {
			t.Fatal(name, string(data), err)
		}
	}
	entries, err := os.ReadDir(filepath.Join(root, "src/app/components"))
	if err != nil {
		t.Fatal(err)
	}
	for _, entry := range entries {
		if strings.HasPrefix(entry.Name(), "component_") {
			t.Fatal("orphan", entry.Name())
		}
	}
}
