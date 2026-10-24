package componentbuilder

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPrepareVersionCopiesContextWithoutChangingSource(t *testing.T) {
	root := configuredManagementFixture(t)
	source := "workspace/blocks/component_old/v1"
	context := `{"componentId":"component_old","version":"v1","componentPath":"component_old/v1","prompts":["Three.js"]}`
	writeBuilderFile(t, root, source+"/agent-context.json", context)
	version, err := PrepareVersion(root, "component_old", "v1")
	if err != nil || version != "v2" {
		t.Fatal(version, err)
	}
	data, _ := os.ReadFile(filepath.Join(root, source+"/agent-context.json"))
	if string(data) != context {
		t.Fatal("source changed")
	}
	data, err = os.ReadFile(filepath.Join(root, "workspace/blocks/component_old/v2/agent-context.json"))
	if err != nil || !strings.Contains(string(data), `"version": "v2"`) || !strings.Contains(string(data), "component_old/v2") || !strings.Contains(string(data), "Three.js") {
		t.Fatal(string(data), err)
	}
	third, err := PrepareVersion(root, "component_old", "v1")
	if err != nil || third != "v3" {
		t.Fatal(third, err)
	}
	assertDecoyVersions(t, root)
}

func TestPrepareVersionRejectsBrokenContextWithoutPublishing(t *testing.T) {
	root := configuredManagementFixture(t)
	writeBuilderFile(t, root, "workspace/blocks/component_old/v1/agent-context.json", `{"prompts":null}`)
	if _, err := PrepareVersion(root, "component_old", "v1"); err == nil {
		t.Fatal("invalid context accepted")
	}
	if _, err := os.Stat(filepath.Join(root, "workspace/blocks/component_old/v2")); !os.IsNotExist(err) {
		t.Fatal("partial version published")
	}
}

func TestPrepareVersionHTTP(t *testing.T) {
	root := configuredManagementFixture(t)
	w := httptest.NewRecorder()
	NewHandler(root).PrepareVersionHTTP(w, httptest.NewRequest("POST", "/prepare", strings.NewReader(`{"componentId":"component_old","sourceVersion":"v1"}`)))
	if w.Code != 201 {
		t.Fatal(w.Code, w.Body.String())
	}
	var result map[string]string
	if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil || result["status"] != "prepared" || result["version"] != "v2" {
		t.Fatal(result, err)
	}
	data, err := os.ReadFile(filepath.Join(root, "workspace/blocks/component_old/v2/agent-context.json"))
	if err != nil || !strings.Contains(string(data), `"prompts": []`) {
		t.Fatal(string(data), err)
	}
}

func TestPrepareVersionOnceSurvivesRetry(t *testing.T) {
	root := configuredManagementFixture(t)
	operation := "12345678-1234-1234-1234-123456789abc"
	first, err := PrepareVersionOnce(root, "component_old", "v1", operation)
	if err != nil {
		t.Fatal(err)
	}
	second, err := PrepareVersionOnce(root, "component_old", "v1", operation)
	if err != nil || first != second {
		t.Fatal(first, second, err)
	}
	if _, err := os.Stat(filepath.Join(root, "workspace/blocks/component_old/v3")); !os.IsNotExist(err) {
		t.Fatal("retry created another version")
	}
}
