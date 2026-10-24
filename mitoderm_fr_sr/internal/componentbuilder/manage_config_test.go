package componentbuilder

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func configuredManagementFixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	writeBuilderConfig(t, root, map[string]string{"componentsRoot": "workspace/blocks", "pagesRoot": "workspace/screens", "legacyVersions": "settings/defaults.json"})
	for file, data := range map[string]string{
		"workspace/blocks/component_old/identity.json":      `{"id":"component_old"}`,
		"workspace/blocks/component_old/v1/Component.tsx":   `export const key = "component_old.title";`,
		"workspace/screens/Catalog/v1/components-list.json": `[{"key":"position","componentId":"component_old","version":"v1","extra":true},{"key":"keep","componentId":"Footer"}]`,
		"workspace/blocks/Layout/v1/components-list.json":   `[{"key":"child","componentId":"component_old"}]`,
		"settings/defaults.json":                            `{"component_old":"v1","Footer":"v4"}`,
		versionsPath:                                        `{"Decoy":"v3"}`,
	} {
		writeBuilderFile(t, root, file, data)
	}
	return root
}

func TestConfiguredRenameUpdatesReferencesAndMovesFolder(t *testing.T) {
	root := configuredManagementFixture(t)
	w := httptest.NewRecorder()
	NewHandler(root).RenameHTTP(w, httptest.NewRequest("PATCH", "/rename", strings.NewReader(`{"componentId":"component_old","newName":"Benefits"}`)))
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	if _, err := os.Stat(filepath.Join(root, "workspace/blocks/component_old")); !os.IsNotExist(err) {
		t.Fatal("old directory retained")
	}
	for _, file := range []string{"workspace/blocks/Benefits/identity.json", "workspace/blocks/Benefits/v1/Component.tsx", "workspace/screens/Catalog/v1/components-list.json", "workspace/blocks/Layout/v1/components-list.json", "settings/defaults.json"} {
		data, err := os.ReadFile(filepath.Join(root, file))
		if err != nil || strings.Contains(string(data), "component_old") || !strings.Contains(string(data), "Benefits") {
			t.Fatalf("%s: %s, %v", file, data, err)
		}
	}
	assertDecoyVersions(t, root)
}

func TestConfiguredDeleteRemovesFolderAndAllAssignments(t *testing.T) {
	root := configuredManagementFixture(t)
	if err := DeleteComponent(root, "component_old"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, "workspace/blocks/component_old")); !os.IsNotExist(err) {
		t.Fatal("component directory retained")
	}
	for _, file := range []string{"workspace/screens/Catalog/v1/components-list.json", "workspace/blocks/Layout/v1/components-list.json", "settings/defaults.json"} {
		data, err := os.ReadFile(filepath.Join(root, file))
		if err != nil || strings.Contains(string(data), "component_old") {
			t.Fatalf("%s: %s, %v", file, data, err)
		}
	}
	assertDecoyVersions(t, root)
}

func assertDecoyVersions(t *testing.T, root string) {
	t.Helper()
	data, err := os.ReadFile(filepath.Join(root, versionsPath))
	if err != nil || string(data) != `{"Decoy":"v3"}` {
		t.Fatal("legacy fixed path modified", err)
	}
}

func TestConfiguredNameConflict(t *testing.T) {
	root := configuredManagementFixture(t)
	if err := ValidateComponentName(root, "component_old", "Available", map[string]string{"component_old": "v1"}); err != nil {
		t.Fatal(err)
	}
	writeBuilderFile(t, root, "workspace/blocks/Existing/identity.json", `{"id":"Existing"}`)
	if err := ValidateComponentName(root, "component_old", "EXISTING", map[string]string{"component_old": "v1"}); err == nil {
		t.Fatal("configured directory conflict ignored")
	}
}

func TestManagementRejectsMissingConfigWithoutMutation(t *testing.T) {
	for _, operation := range []string{"rename", "delete"} {
		t.Run(operation, func(t *testing.T) {
			root := configuredManagementFixture(t)
			if err := os.Remove(filepath.Join(root, "src/app/config/project.json")); err != nil {
				t.Fatal(err)
			}
			var err error
			if operation == "rename" {
				err = RenameComponent(root, "component_old", "Benefits")
			} else {
				err = DeleteComponent(root, "component_old")
			}
			if err == nil {
				t.Fatal("missing config accepted")
			}
			if _, err := os.Stat(filepath.Join(root, "workspace/blocks/component_old/identity.json")); err != nil {
				t.Fatal(err)
			}
			assertDecoyVersions(t, root)
		})
	}
}

func TestConfiguredManagementRollback(t *testing.T) {
	for _, operation := range []string{"rename", "delete"} {
		t.Run(operation, func(t *testing.T) {
			root := configuredManagementFixture(t)
			files := []string{"settings/defaults.json", "workspace/screens/Catalog/v1/components-list.json", "workspace/blocks/Layout/v1/components-list.json"}
			before := map[string]string{}
			for _, file := range files {
				data, err := os.ReadFile(filepath.Join(root, file))
				if err != nil {
					t.Fatal(err)
				}
				before[file] = string(data)
			}
			if err := os.Mkdir(filepath.Join(root, "settings/defaults.json.builder-tmp"), 0755); err != nil {
				t.Fatal(err)
			}
			var err error
			if operation == "rename" {
				err = RenameComponent(root, "component_old", "Benefits")
			} else {
				err = DeleteComponent(root, "component_old")
			}
			if err == nil {
				t.Fatal("write failure ignored")
			}
			for file, want := range before {
				data, err := os.ReadFile(filepath.Join(root, file))
				if err != nil || string(data) != want {
					t.Fatalf("rollback failed: %s", file)
				}
			}
			if _, err := os.Stat(filepath.Join(root, "workspace/blocks/component_old/identity.json")); err != nil {
				t.Fatal(err)
			}
		})
	}
}

func TestManagementDoesNotUseLegacyPathsWithoutConfig(t *testing.T) {
	for _, operation := range []string{"rename", "delete"} {
		t.Run(operation, func(t *testing.T) {
			root := deleteFixture(t)
			if err := os.Remove(filepath.Join(root, "src/app/config/project.json")); err != nil {
				t.Fatal(err)
			}
			var err error
			if operation == "rename" {
				err = RenameComponent(root, "component_old", "Benefits")
			} else {
				err = DeleteComponent(root, "component_old")
			}
			if err == nil {
				t.Fatal("operation fell back to legacy paths")
			}
			if _, err := os.Stat(filepath.Join(root, "src/app/components/component_old/identity.json")); err != nil {
				t.Fatal(err)
			}
		})
	}
}
