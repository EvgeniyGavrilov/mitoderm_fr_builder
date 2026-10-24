package componentbuilder

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Копируем реальную карту в тестовый проект; production не использует fallback.
const versionsPath = "src/app/versioning/component-versions.json"

func writeBuilderConfig(t *testing.T, root string, overrides map[string]string) {
	t.Helper()
	data, err := os.ReadFile("../../../mitoderm_fr/src/app/config/project.json")
	if err != nil {
		t.Fatal(err)
	}
	var config map[string]any
	if err = json.Unmarshal(data, &config); err != nil {
		t.Fatal(err)
	}
	paths := config["paths"].(map[string]any)
	for key, value := range overrides {
		paths[key] = value
	}
	data, err = json.Marshal(config)
	if err != nil {
		t.Fatal(err)
	}
	writeBuilderFile(t, root, "src/app/config/project.json", string(data))
}

func writeBuilderFile(t *testing.T, root, path, data string) {
	t.Helper()
	file := filepath.Join(root, path)
	if err := os.MkdirAll(filepath.Dir(file), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, []byte(data), 0644); err != nil {
		t.Fatal(err)
	}
}

func TestCreateUsesConfiguredPaths(t *testing.T) {
	root := t.TempDir()
	writeBuilderConfig(t, root, map[string]string{"componentsRoot": "custom/blocks", "pagesRoot": "custom/screens", "componentTemplate": "blueprints/section", "legacyVersions": "settings/defaults.json"})
	target := "custom/screens/Catalog/v1/content/components-list.json"
	for name, data := range map[string]string{target: "[]", "settings/defaults.json": "{}", versionsPath: `{"Old":"v2"}`, "blueprints/section/index.ts": "// configured template", "custom/blocks/.keep": ""} {
		writeBuilderFile(t, root, name, data)
	}
	body, _ := json.Marshal(Request{SourceFile: target, Label: "New", ExpectedRevision: Revision([]byte("[]"))})
	w := httptest.NewRecorder()
	NewHandler(root).ServeHTTP(w, httptest.NewRequest("POST", "/ui-builder/component-builder", strings.NewReader(string(body))))
	if w.Code != 201 {
		t.Fatal(w.Code, w.Body.String())
	}
	var response struct{ ComponentID string }
	if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil {
		t.Fatal(err)
	}
	folder := "custom/blocks/" + response.ComponentID
	data, err := os.ReadFile(filepath.Join(root, folder, "index.ts"))
	if err != nil || string(data) != "// configured template" {
		t.Fatalf("template: %s, %v", data, err)
	}
	data, _ = os.ReadFile(filepath.Join(root, "settings/defaults.json"))
	if !strings.Contains(string(data), response.ComponentID) {
		t.Fatal("configured defaults not updated")
	}
	data, _ = os.ReadFile(filepath.Join(root, versionsPath))
	if string(data) != `{"Old":"v2"}` {
		t.Fatal("old defaults modified")
	}
	if _, err := os.Stat(filepath.Join(root, "src/app/components", response.ComponentID)); !os.IsNotExist(err) {
		t.Fatal("old component root used")
	}
	// Старый корень списка больше не разрешён, даже если файл существует.
	writeBuilderFile(t, root, listPath, "[]")
	w = httptest.NewRecorder()
	NewHandler(root).ServeHTTP(w, httptest.NewRequest("GET", "/ui-builder/component-builder?sourceFile="+listPath, nil))
	if w.Code != 400 {
		t.Fatal("old source root accepted", w.Code)
	}
}

func TestCreateRequiresProjectConfig(t *testing.T) {
	root := t.TempDir()
	writeBuilderFile(t, root, listPath, "[]")
	for _, contents := range []string{"missing", "{}", "invalid"} {
		if contents != "missing" {
			writeBuilderFile(t, root, "src/app/config/project.json", contents)
		}
		w := httptest.NewRecorder()
		NewHandler(root).ServeHTTP(w, httptest.NewRequest("GET", "/ui-builder/component-builder?sourceFile="+listPath, nil))
		if w.Code != 500 {
			t.Fatal(contents, w.Code, w.Body.String())
		}
	}
}

func TestConfiguredCreateRollsBackOnPublishFailure(t *testing.T) {
	root := t.TempDir()
	writeBuilderConfig(t, root, map[string]string{"componentsRoot": "custom/blocks", "pagesRoot": "custom/screens", "componentTemplate": "blueprints/section", "legacyVersions": "settings/defaults.json"})
	target := "custom/screens/Catalog/v1/components-list.json"
	for name, data := range map[string]string{target: "[]", "settings/defaults.json": "{}", "blueprints/section/index.ts": "// template", "custom/blocks/.keep": ""} {
		writeBuilderFile(t, root, name, data)
	}
	if err := os.Mkdir(filepath.Join(root, target+".builder-tmp"), 0755); err != nil {
		t.Fatal(err)
	}
	body, _ := json.Marshal(Request{SourceFile: target, Label: "New", ExpectedRevision: Revision([]byte("[]"))})
	w := httptest.NewRecorder()
	NewHandler(root).ServeHTTP(w, httptest.NewRequest("POST", "/ui-builder/component-builder", strings.NewReader(string(body))))
	if w.Code != 500 {
		t.Fatal(w.Code, w.Body.String())
	}
	for file, want := range map[string]string{target: "[]", "settings/defaults.json": "{}"} {
		data, err := os.ReadFile(filepath.Join(root, file))
		if err != nil || string(data) != want {
			t.Fatalf("rollback %s: %s, %v", file, data, err)
		}
	}
	entries, err := os.ReadDir(filepath.Join(root, "custom/blocks"))
	if err != nil || len(entries) != 1 || entries[0].Name() != ".keep" {
		t.Fatalf("component left after rollback: %+v, %v", entries, err)
	}
}

func TestConfiguredTemplateRejectsSymlinkParent(t *testing.T) {
	root := t.TempDir()
	writeBuilderConfig(t, root, map[string]string{"componentTemplate": "linked/section"})
	writeBuilderFile(t, root, "actual/section/index.ts", "// template")
	if err := os.Symlink(filepath.Join(root, "actual"), filepath.Join(root, "linked")); err != nil {
		t.Fatal(err)
	}
	if _, err := copyTemplate(root, "component_test"); err == nil {
		t.Fatal("symlink template accepted")
	}
}
