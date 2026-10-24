package componentbuilder

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func renameFixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	writeBuilderConfig(t, root, nil)
	files := map[string]string{
		versionsPath: `{"component_old":"v2","Footer":"v4"}`,
		listPath:     `[{"key":"component_old","componentId":"component_old","label":"My section"}]`,
		"src/app/components/component_old/identity.json":        `{"id":"component_old"}`,
		"src/app/components/component_old/v1/Component.dict.ts": `export const dictionary = {"component_old.title": L("Title","Title","Title")};`,
		"src/app/components/component_old/v2/Component.tsx":     `const key = "component_old.title"; const unrelated = "component_older.title";`,
		"src/app/pages/Other.tsx":                               `import { Component } from "../components/component_old";`,
	}
	for name, content := range files {
		path := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(content), 0644); err != nil {
			t.Fatal(err)
		}
	}
	return root
}

func TestRenameComponent(t *testing.T) {
	root := renameFixture(t)
	if err := RenameComponent(root, "component_old", "Benefits"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, "src/app/components/component_old")); !os.IsNotExist(err) {
		t.Fatal("old directory retained")
	}
	for path, want := range map[string]string{
		versionsPath: `"Benefits":"v2"`,
		listPath:     `"componentId":"Benefits"`,
		"src/app/components/Benefits/identity.json":        `"id":"Benefits"`,
		"src/app/components/Benefits/v1/Component.dict.ts": `"Benefits.title"`,
		"src/app/components/Benefits/v2/Component.tsx":     `"Benefits.title"`,
		"src/app/pages/Other.tsx":                          `../components/Benefits"`,
	} {
		data, err := os.ReadFile(filepath.Join(root, path))
		if err != nil || !strings.Contains(string(data), want) {
			t.Fatalf("%s: %s %v", path, data, err)
		}
	}
	data, _ := os.ReadFile(filepath.Join(root, "src/app/components/Benefits/v2/Component.tsx"))
	if !strings.Contains(string(data), "component_older.title") {
		t.Fatal("unrelated key modified")
	}
	if err := RenameComponent(root, "Benefits", "Benefits"); err != nil {
		t.Fatal(err)
	}
}

func TestRenameRefusesConflictAndTraversal(t *testing.T) {
	for _, target := range []string{"Footer", "../Bad"} {
		root := renameFixture(t)
		before, _ := os.ReadFile(filepath.Join(root, versionsPath))
		if RenameComponent(root, "component_old", target) == nil {
			t.Fatal("invalid rename accepted")
		}
		after, _ := os.ReadFile(filepath.Join(root, versionsPath))
		if string(before) != string(after) {
			t.Fatal("config modified after refusal")
		}
		if _, err := os.Stat(filepath.Join(root, "src/app/components/component_old")); err != nil {
			t.Fatal(err)
		}
	}
}

// Ошибка поздней записи должна восстановить уже обновлённые файлы компонента.
func TestRenameRollsBackWriteFailure(t *testing.T) {
	root := renameFixture(t)
	if err := os.Mkdir(filepath.Join(root, versionsPath+".builder-tmp"), 0755); err != nil {
		t.Fatal(err)
	}
	if RenameComponent(root, "component_old", "Benefits") == nil {
		t.Fatal("write failure ignored")
	}
	data, err := os.ReadFile(filepath.Join(root, "src/app/components/component_old/identity.json"))
	if err != nil || !strings.Contains(string(data), "component_old") {
		t.Fatal("identity not restored", err)
	}
	data, err = os.ReadFile(filepath.Join(root, listPath))
	if err != nil || strings.Contains(string(data), "Benefits") {
		t.Fatal("page not restored", err)
	}
	if _, err = os.Stat(filepath.Join(root, "src/app/components/Benefits")); !os.IsNotExist(err) {
		t.Fatal("new folder retained")
	}
}
