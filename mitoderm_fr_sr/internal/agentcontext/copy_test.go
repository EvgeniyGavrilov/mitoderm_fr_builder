package agentcontext

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestRebindPreservesPromptsAndExtraFields(t *testing.T) {
	data := []byte(`{"componentId":"Old","version":"v1","componentPath":"Old/v1","guidelinePath":"old.md","prompts":["Three.js"],"extra":{"keep":true}}`)
	result, err := Rebind(data, "ExocellMaskMain", "v2")
	if err != nil {
		t.Fatal(err)
	}
	var context struct {
		ComponentID, Version, ComponentPath, GuidelinePath string
		Prompts                                            []string
		Extra                                              map[string]bool
	}
	if err := json.Unmarshal(result, &context); err != nil {
		t.Fatal(err)
	}
	if context.ComponentID != "ExocellMaskMain" || context.Version != "v2" || context.ComponentPath != "ExocellMaskMain/v2" || len(context.Prompts) != 1 || context.Prompts[0] != "Three.js" || !context.Extra["keep"] {
		t.Fatal(string(result))
	}
	if _, err := Rebind([]byte(`{"prompts":null}`), "Example", "v1"); err == nil {
		t.Fatal("invalid prompts accepted")
	}
}

func TestEnsureMissingKeepsExistingContext(t *testing.T) {
	root := t.TempDir()
	config, err := os.ReadFile("../../../mitoderm_fr/src/app/config/project.json")
	if err != nil {
		t.Fatal(err)
	}
	files := map[string][]byte{"src/app/config/project.json": config, "src/app/components/Example/identity.json": []byte(`{"id":"Example"}`), "src/app/components/Example/v1/agent-context.json": []byte(`{"prompts":["Keep me"]}`), "src/app/components/Example/v2/Component.tsx": []byte("export {}")}
	for name, data := range files {
		path := filepath.Join(root, name)
		os.MkdirAll(filepath.Dir(path), 0755)
		if err := os.WriteFile(path, data, 0644); err != nil {
			t.Fatal(err)
		}
	}
	count, err := EnsureMissing(root)
	if err != nil || count != 1 {
		t.Fatal(count, err)
	}
	data, _ := os.ReadFile(filepath.Join(root, "src/app/components/Example/v1/agent-context.json"))
	if string(data) != string(files["src/app/components/Example/v1/agent-context.json"]) {
		t.Fatal("existing context changed")
	}
	data, _ = os.ReadFile(filepath.Join(root, "src/app/components/Example/v2/agent-context.json"))
	var context Context
	if err := json.Unmarshal(data, &context); err != nil || context.ComponentID != "Example" || context.Version != "v2" || context.Prompts == nil {
		t.Fatal(string(data), err)
	}
}
