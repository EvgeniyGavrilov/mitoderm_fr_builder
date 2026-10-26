package agentcontext

import (
	"encoding/json"
	"mitoderm.local/service/internal/projectconfig"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPageContextRebindAndEnsurePreserveIdentityAndPrompts(t *testing.T) {
	data, err := os.ReadFile("../../../mitoderm_fr/src/app/config/project.json")
	if err != nil {
		t.Fatal(err)
	}
	var config projectconfig.Config
	if err = json.Unmarshal(data, &config); err != nil {
		t.Fatal(err)
	}
	config.Paths.PagesRoot = "workspace/screens"
	config.EntityFiles.Identity = "id.json"
	config.EntityFiles.AgentContext = "context.json"
	config.EntityFiles.Guidelines = "RULES.md"
	source := []byte(`{"kind":"page","entityId":"Home","version":"v1","prompts":["Keep RTL"],"extra":true}`)
	rebound, err := RebindFor(config, projectconfig.PageKind, source, "Home", "v2")
	if err != nil {
		t.Fatal(err)
	}
	var got map[string]any
	_ = json.Unmarshal(rebound, &got)
	if got["kind"] != "page" || got["entityId"] != "Home" || got["entityPath"] != "Home/v2" || got["guidelinePath"] != "workspace/screens/RULES.md" || got["extra"] != true || got["prompts"].([]any)[0] != "Keep RTL" {
		t.Fatal(string(rebound))
	}
	root := t.TempDir()
	put := func(file string, value []byte) {
		t.Helper()
		name := filepath.Join(root, file)
		if err := os.MkdirAll(filepath.Dir(name), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(name, value, 0644); err != nil {
			t.Fatal(err)
		}
	}
	data, _ = json.Marshal(config)
	put(projectconfig.ConfigPath, data)
	put("workspace/screens/Home/id.json", []byte(`{"id":"Home","productId":"keep"}`))
	put("workspace/screens/Home/v1/context.json", source)
	put("workspace/screens/Home/v2/Page.tsx", []byte("export {}"))
	count, err := EnsureMissingFor(root, projectconfig.PageKind)
	if err != nil || count != 1 {
		t.Fatal(count, err)
	}
	kept, _ := os.ReadFile(filepath.Join(root, "workspace/screens/Home/v1/context.json"))
	if string(kept) != string(source) {
		t.Fatal("existing context overwritten")
	}
	count, err = EnsureMissingFor(root, projectconfig.PageKind)
	if err != nil || count != 0 {
		t.Fatal("not idempotent", count, err)
	}
}

func TestPageHTTPContextRoundTrip(t *testing.T) {
	root := t.TempDir()
	config, err := os.ReadFile("../../../mitoderm_fr/src/app/config/project.json")
	if err != nil {
		t.Fatal(err)
	}
	put := func(name, data string) {
		t.Helper()
		file := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(file), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, []byte(data), 0644); err != nil {
			t.Fatal(err)
		}
	}
	put("src/app/config/project.json", string(config))
	put("src/app/pages/Home/identity.json", `{"id":"Home","kind":"page"}`)
	put("src/app/pages/Home/v1/agent-context.json", `{"kind":"page","entityId":"Home","version":"v1","prompts":[],"extra":"keep"}`)
	handler := NewPageHandler(root)
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, httptest.NewRequest("GET", "/?entityId=Home&version=v1", nil))
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	var current Response
	_ = json.Unmarshal(w.Body.Bytes(), &current)
	w = httptest.NewRecorder()
	handler.ServeHTTP(w, httptest.NewRequest("PUT", "/?entityId=Home&version=v1", strings.NewReader(`{"expectedRevision":"`+current.Revision+`","prompts":["test"]}`)))
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	data, _ := os.ReadFile(filepath.Join(root, "src/app/pages/Home/v1/agent-context.json"))
	if !strings.Contains(string(data), "keep") || !strings.Contains(string(data), "test") {
		t.Fatal(string(data))
	}
}
