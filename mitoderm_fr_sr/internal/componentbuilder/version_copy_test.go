package componentbuilder

import (
	"encoding/json"
	"mitoderm.local/service/internal/entityversion"
	"mitoderm.local/service/internal/projectconfig"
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
	versionModule := "export { Component } from \"./Component\";\nexport { dictionary } from \"./Component.dict\";\n"
	writeBuilderFile(t, root, source+"/useVersion.ts", versionModule)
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
	data, err = os.ReadFile(filepath.Join(root, "workspace/blocks/component_old/v2/useVersion.ts"))
	if err != nil || string(data) != versionModule {
		t.Fatal("version module was not copied unchanged", err)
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

func TestPrepareVersionUsesPassportAndRebindsVersionMetadata(t *testing.T) {
	root := configuredManagementFixture(t)
	base := "workspace/blocks/component_old"
	writeBuilderFile(t, root, base+"/identity.json", `{"schemaVersion":1,"id":"component_old","kind":"component","recommendedVersion":"v1","nextVersionNumber":7,"versions":["v1"]}`)
	writeBuilderFile(t, root, base+"/v1/version.json", `{"schemaVersion":1,"version":"v1","entry":"Component.tsx"}`)
	next, err := NextVersion(root, "component_old")
	if err != nil || next != "v7" {
		t.Fatal(next, err)
	}
	version, err := PrepareVersion(root, "component_old", "v1")
	if err != nil || version != "v7" {
		t.Fatal(version, err)
	}
	data, err := os.ReadFile(filepath.Join(root, base, "v7/version.json"))
	if err != nil || !strings.Contains(string(data), `"version": "v7"`) {
		t.Fatal(string(data), err)
	}
	data, _ = os.ReadFile(filepath.Join(root, base, "identity.json"))
	if !strings.Contains(string(data), `"nextVersionNumber": 8`) {
		t.Fatal(string(data))
	}
}

func TestPreparePageVersionUsesConfiguredRootAndPreservesContent(t *testing.T) {
	root := configuredManagementFixture(t)
	base := "workspace/screens/Catalog"
	writeBuilderFile(t, root, base+"/identity.json", `{"schemaVersion":1,"id":"Catalog","kind":"page","recommendedVersion":"v1","nextVersionNumber":2,"versions":["v1"],"productId":"keep"}`)
	writeBuilderFile(t, root, base+"/v1/version.json", `{"schemaVersion":1,"version":"v1","entry":"Page.tsx","composition":"components-list.json"}`)
	writeBuilderFile(t, root, base+"/v1/Page.tsx", "export const Page = () => null;")
	writeBuilderFile(t, root, base+"/v1/components-list.json", `[{"key":"hero","componentId":"Hero","version":"v1"}]`)
	writeBuilderFile(t, root, base+"/v1/agent-context.json", `{"kind":"page","entityId":"Catalog","entityPath":"Catalog/v1","version":"v1","prompts":["keep"]}`)
	version, err := PrepareEntityVersion(root, projectconfig.PageKind, "Catalog", "v1", "")
	if err != nil || version != "v2" {
		t.Fatal(version, err)
	}
	for _, file := range []string{"Page.tsx", "components-list.json"} {
		original, _ := os.ReadFile(filepath.Join(root, base, "v1", file))
		copied, err := os.ReadFile(filepath.Join(root, base, "v2", file))
		if err != nil || string(copied) != string(original) {
			t.Fatal(file, err)
		}
	}
	data, _ := os.ReadFile(filepath.Join(root, base, "v2/agent-context.json"))
	if !strings.Contains(string(data), "Catalog/v2") || !strings.Contains(string(data), "keep") {
		t.Fatal(string(data))
	}
	passport, err := entityversion.New(root).Read(projectconfig.PageKind, "Catalog")
	if err != nil || len(passport.Versions) != 1 || passport.NextVersionNumber != 3 {
		t.Fatal(passport, err)
	}
}
