package componentbuilder

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"mitoderm.local/service/internal/componentareas"
)

func TestVersionCopyAndRenameKeepAreasOwnedAndIndependent(t *testing.T) {
	data := `{"schemaVersion":1,"enabled":false,"areas":[{"id":"component_old","name":"component_old","href":"/product/component_old","label":{"en":"component_old","ru":"","he":""},"desktop":[50,50,20,20],"mobile":[50,50,40,30]}]}`
	legacy := `{"schemaVersion":1,"images":{"desktop":"component_old.webp","mobile":"b.webp"},"areas":[]}`
	t.Run("independent documents", func(t *testing.T) {
		root := configuredManagementFixture(t)
		base := "workspace/blocks/component_old"
		writeBuilderFile(t, root, base+"/identity.json", `{"schemaVersion":1,"id":"component_old","kind":"component","recommendedVersion":"v1","nextVersionNumber":2,"versions":["v1"]}`)
		writeBuilderFile(t, root, base+"/v1/version.json", `{"schemaVersion":1,"version":"v1","entry":"Component.tsx"}`)
		writeBuilderFile(t, root, base+"/v1/link-areas.json", data)
		writeBuilderFile(t, root, base+"/v1/areas.json", legacy)
		read := func(id, version string) componentareas.LayerResponse {
			w := httptest.NewRecorder()
			componentareas.NewHandler(root).Layer(w, httptest.NewRequest("GET", "/?componentId="+id+"&version="+version, nil))
			var response componentareas.LayerResponse
			if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &response) != nil {
				t.Fatal(w.Code, w.Body.String())
			}
			return response
		}
		before := read("component_old", "v1")
		operation := "12345678-1234-1234-1234-123456789abc"
		version, err := PrepareVersionOnce(root, "component_old", "v1", operation)
		if err != nil || version != "v2" {
			t.Fatal(version, err)
		}
		copyPath := filepath.Join(root, base, "v2/link-areas.json")
		copied, err := os.ReadFile(copyPath)
		if err != nil || string(copied) != data {
			t.Fatal("copy altered or lost areas", err)
		}
		after := read("component_old", "v2")
		if after.Revision == before.Revision {
			t.Fatal("copy reused revision from source version")
		}
		after.Document.Enabled = !after.Document.Enabled
		payload, _ := json.Marshal(map[string]any{"componentId": "component_old", "version": "v2", "expectedRevision": after.Revision, "document": after.Document})
		w := httptest.NewRecorder()
		componentareas.NewHandler(root).Layer(w, httptest.NewRequest("PATCH", "/", bytes.NewReader(payload)))
		if w.Code != 200 {
			t.Fatal(w.Code, w.Body.String())
		}
		source, _ := os.ReadFile(filepath.Join(root, base, "v1/link-areas.json"))
		if string(source) != data {
			t.Fatal("editing copy changed source")
		}
		updated, _ := os.ReadFile(copyPath)
		retry, err := PrepareVersionOnce(root, "component_old", "v1", operation)
		if err != nil || retry != version {
			t.Fatal(retry, err)
		}
		repeated, _ := os.ReadFile(copyPath)
		if !bytes.Equal(updated, repeated) {
			t.Fatal("retry overwrote copied version edits")
		}
		if err := RenameComponent(root, "component_old", "Benefits"); err != nil {
			t.Fatal(err)
		}
		renamed, _ := os.ReadFile(filepath.Join(root, "workspace/blocks/Benefits/v2/link-areas.json"))
		if !bytes.Equal(updated, renamed) {
			t.Fatal("rename rewrote user area content")
		}
		owner := read("Benefits", "v2")
		if owner.ComponentID != "Benefits" || owner.Revision == after.Revision {
			t.Fatal("rename did not bind owner")
		}
		if owner.Document.Areas[0].Name != "component_old" {
			t.Fatal("caption was rewritten as an owner ID")
		}
		legacyCopy, err := os.ReadFile(filepath.Join(root, "workspace/blocks/Benefits/v2/areas.json"))
		if err != nil || string(legacyCopy) != legacy {
			t.Fatal("copy or rename changed legacy settings", err)
		}
	})
}

func TestGeneratedComponentsDoNotInheritAnotherComponentsLayer(t *testing.T) {
	plan, err := Generate(Request{SourceFile: listPath, ExpectedRevision: Revision([]byte(`[]`)), Label: "Fresh"}, Snapshot{FrontendRoot: "../../../mitoderm_fr", List: []byte(`[]`), Versions: []byte(`{}`)})
	if err != nil {
		t.Fatal(err)
	}
	for name := range plan.Files {
		if filepath.Base(name) == "areas.json" || filepath.Base(name) == "link-areas.json" {
			t.Fatal("new component unexpectedly inherited an area layer", name)
		}
	}
}
