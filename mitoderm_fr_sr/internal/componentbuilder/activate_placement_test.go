package componentbuilder

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestActivatePlacementUpdatesOnlyMatchingBlock(t *testing.T) {
	root := configuredManagementFixture(t)
	file := "workspace/screens/Example/v1/Page/components-list.json"
	writeBuilderFile(t, root, file, `[{"key":"first","componentId":"component_old","version":"v1","props":{"keep":true}},{"key":"second","componentId":"component_old","version":"v1"}]`)
	if err := ActivatePlacement(root, PlacementTarget{SourceFile: file, BlockKey: "first"}, "component_old", "v1", "v2"); err != nil {
		t.Fatal(err)
	}
	data, _ := os.ReadFile(filepath.Join(root, file))
	if strings.Count(string(data), `"v2"`) != 1 || !strings.Contains(string(data), `"keep": true`) {
		t.Fatal(string(data))
	}
	before := string(data)
	if err := ActivatePlacement(root, PlacementTarget{SourceFile: file, BlockKey: "first"}, "Other", "v1", "v3"); err == nil {
		t.Fatal("changed component accepted")
	}
	data, _ = os.ReadFile(filepath.Join(root, file))
	if string(data) != before {
		t.Fatal("conflict wrote list")
	}
	if err := ActivatePlacement(root, PlacementTarget{SourceFile: "../escape.json", BlockKey: "first"}, "component_old", "v1", "v2"); err == nil {
		t.Fatal("escape accepted")
	}
}

func TestActivationChecksExpectedSavedVersion(t *testing.T) {
	root := configuredManagementFixture(t)
	file := "workspace/screens/Catalog/v1/components-list.json"
	expected := "v4"
	if err := ActivatePlacement(root, PlacementTarget{SourceFile: file, BlockKey: "position", ExpectedVersion: &expected}, "component_old", "v1", "v3"); err == nil {
		t.Fatal("concurrent version change ignored")
	}
	expected = "v1"
	if err := ActivatePlacement(root, PlacementTarget{SourceFile: file, BlockKey: "position", ExpectedVersion: &expected}, "component_old", "v2", "v3"); err != nil {
		t.Fatal(err)
	}
}

func TestActivatePlacementHTTP(t *testing.T) {
	root := configuredManagementFixture(t)
	writeBuilderFile(t, root, "workspace/blocks/component_old/v2/agent-context.json", `{}`)
	writeBuilderFile(t, root, "workspace/blocks/component_old/index.ts", `const versions = () => ({v1:{},v2:{}});`)
	h := NewHandler(root)
	request := `{"componentId":"component_old","sourceVersion":"v1","version":"v2","placement":{"sourceFile":"workspace/screens/Catalog/v1/components-list.json","blockKey":"position","expectedVersion":"v1"}}`
	w := httptest.NewRecorder()
	h.ActivatePlacementHTTP(w, httptest.NewRequest("PATCH", "/activate", strings.NewReader(request)))
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	w = httptest.NewRecorder()
	h.ActivatePlacementHTTP(w, httptest.NewRequest("GET", "/activate", nil))
	if w.Code != 405 {
		t.Fatal(w.Code)
	}
	w = httptest.NewRecorder()
	h.ActivatePlacementHTTP(w, httptest.NewRequest("PATCH", "/activate", strings.NewReader(strings.Replace(request, `"v2"`, `"v99"`, 1))))
	if w.Code != 400 {
		t.Fatal(w.Code, w.Body.String())
	}
}
