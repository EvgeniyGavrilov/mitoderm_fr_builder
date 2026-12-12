package componentbuilder

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func deleteFixture(t *testing.T) string {
	root := renameFixture(t)
	// Обычная страница использует JSON и glob, а не прямой импорт.
	if err := os.Remove(filepath.Join(root, "src/app/pages/Other.tsx")); err != nil {
		t.Fatal(err)
	}
	other := filepath.Join(root, "src/app/pages/Other/components-list.json")
	os.MkdirAll(filepath.Dir(other), 0755)
	os.WriteFile(other, []byte(`[{"key":"first","componentId":"Footer"},{"key":"second-instance","componentId":"component_old"},{"key":"last","componentId":"Footer"}]`), 0644)
	required := filepath.Join(root, "src/app/pages/components-required.json")
	os.WriteFile(required, []byte(`{"component_old":{"versions":["v2"],"prepareScript":"src/app/components/component_old/prepare.go"},"Footer":{"versions":["v1"]}}`), 0644)
	return root
}

func TestDeleteRemovesEveryVersionAndPageReference(t *testing.T) {
	root := deleteFixture(t)
	nested := "src/app/components/Layout/v2/components-list.json"
	if err := os.MkdirAll(filepath.Dir(filepath.Join(root, nested)), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, nested), []byte(`[{"key":"child","componentId":"component_old"},{"key":"footer","componentId":"Footer"}]`), 0644); err != nil {
		t.Fatal(err)
	}
	if err := DeleteComponent(root, "component_old"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, "src/app/components/component_old")); !os.IsNotExist(err) {
		t.Fatal("component retained")
	}
	for _, path := range []string{versionsPath, listPath, "src/app/pages/Other/components-list.json", "src/app/pages/components-required.json", nested} {
		data, err := os.ReadFile(filepath.Join(root, path))
		if err != nil || strings.Contains(string(data), "component_old") {
			t.Fatal(path, string(data), err)
		}
	}
	data, _ := os.ReadFile(filepath.Join(root, "src/app/pages/Other/components-list.json"))
	if !strings.Contains(string(data), "first") || !strings.Contains(string(data), "last") {
		t.Fatal("neighbours deleted")
	}
	data, _ = os.ReadFile(filepath.Join(root, versionsPath))
	if !strings.Contains(string(data), "Footer") {
		t.Fatal("unrelated version removed")
	}
	data, _ = os.ReadFile(filepath.Join(root, "src/app/pages/components-required.json"))
	if !strings.Contains(string(data), "Footer") {
		t.Fatal("unrelated requirement removed")
	}
}

func TestDeleteRefusesExternalReference(t *testing.T) {
	root := renameFixture(t)
	before, _ := os.ReadFile(filepath.Join(root, versionsPath))
	if DeleteComponent(root, "component_old") == nil {
		t.Fatal("would leave a broken import")
	}
	after, _ := os.ReadFile(filepath.Join(root, versionsPath))
	if string(before) != string(after) {
		t.Fatal("partial mutation")
	}
}

func TestDeleteRollsBackWriteFailure(t *testing.T) {
	root := deleteFixture(t)
	before, _ := os.ReadFile(filepath.Join(root, listPath))
	os.Mkdir(filepath.Join(root, versionsPath+".builder-tmp"), 0755)
	if DeleteComponent(root, "component_old") == nil {
		t.Fatal("failure ignored")
	}
	after, _ := os.ReadFile(filepath.Join(root, listPath))
	if string(before) != string(after) {
		t.Fatal("page not restored")
	}
	if _, err := os.Stat(filepath.Join(root, "src/app/components/component_old/v2/Component.tsx")); err != nil {
		t.Fatal(err)
	}
}

func TestDeleteRefusesInvalidTargets(t *testing.T) {
	for _, id := range []string{"../Outside", "Footer", "missing", ""} {
		if DeleteComponent(deleteFixture(t), id) == nil {
			t.Fatal("invalid target accepted", id)
		}
	}
}
