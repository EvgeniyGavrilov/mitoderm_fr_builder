package routing

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"mitoderm.local/service/internal/projectconfig"
)

// Фиксированный путь оставлен только как старый адрес для проверки миграции.
const legacyRoutesPath = "src/app/routing/routes.json"

func writeRoutingConfig(t *testing.T, root, routes string) {
	t.Helper()
	config, err := projectconfig.Load("../../../mitoderm_fr")
	if err != nil {
		t.Fatal(err)
	}
	config.Paths.Routes = routes
	data, err := json.Marshal(config)
	if err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(root, projectconfig.ConfigPath)
	if err := os.MkdirAll(filepath.Dir(file), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, data, 0644); err != nil {
		t.Fatal(err)
	}
}

func TestRoutesUseConfiguredPathForReadAndSave(t *testing.T) {
	root := t.TempDir()
	const target = "settings/navigation/tree.json"
	writeRoutingConfig(t, root, target)
	for _, file := range []string{target, legacyRoutesPath} {
		path := filepath.Join(root, file)
		if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(fixture), 0644); err != nil {
			t.Fatal(err)
		}
	}
	h := NewHandler(root)
	get := send(h, "GET", "")
	if get.Code != 200 {
		t.Fatal(get.Code, get.Body.String())
	}
	var state snapshot
	if err := json.Unmarshal(get.Body.Bytes(), &state); err != nil {
		t.Fatal(err)
	}
	body, _ := json.Marshal(update{RouteID: "events", Label: "Events", Path: "schedule", ExpectedRevision: state.Revision})
	result := send(h, "PATCH", string(body))
	if result.Code != 200 {
		t.Fatal(result.Code, result.Body.String())
	}
	data, _ := os.ReadFile(filepath.Join(root, target))
	if !strings.Contains(string(data), `"path": "schedule"`) {
		t.Fatal("configured file was not updated")
	}
	old, _ := os.ReadFile(filepath.Join(root, legacyRoutesPath))
	if string(old) != fixture {
		t.Fatal("old fixed path was modified")
	}
}

func TestInvalidProjectConfigNeverFallsBackToOldRoutes(t *testing.T) {
	for _, value := range []string{"missing", "{}", "broken"} {
		t.Run(value, func(t *testing.T) {
			h, path := setup(t)
			file := filepath.Join(h.root, projectconfig.ConfigPath)
			var err error
			if value == "missing" {
				err = os.Remove(file)
			} else {
				err = os.WriteFile(file, []byte(value), 0644)
			}
			if err != nil {
				t.Fatal(err)
			}
			for _, method := range []string{"GET", "PATCH"} {
				if response := send(h, method, `{}`); response.Code != 500 {
					t.Fatalf("%s accepted invalid config: %d", method, response.Code)
				}
			}
			data, _ := os.ReadFile(path)
			if string(data) != fixture {
				t.Fatal("routes mutated")
			}
		})
	}
}

func TestConfiguredRoutesRejectSymlinkParent(t *testing.T) {
	root := t.TempDir()
	const target = "linked/routes.json"
	writeRoutingConfig(t, root, target)
	actual := filepath.Join(root, "actual")
	if err := os.MkdirAll(actual, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(actual, "routes.json"), []byte(fixture), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(actual, filepath.Join(root, "linked")); err != nil {
		t.Fatal(err)
	}
	if response := send(NewHandler(root), "GET", ""); response.Code != 500 {
		t.Fatal("symlink parent accepted")
	}
}
