package agent

import (
	"encoding/json"
	"errors"
	"mitoderm.local/service/internal/componentbuilder"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Проверяем настоящий обработчик событий, не запуская модель.
func TestVersionPublicationWaitsForSuccessfulTurn(t *testing.T) {
	for _, status := range []string{"completed", "failed", "interrupted"} {
		t.Run(status, func(t *testing.T) {
			s := New(t.TempDir(), "codex")
			s.state.ThreadID = "thread"
			s.turnID = "turn"
			calls := 0
			s.publishVersion = func(id, version string) error {
				calls++
				if id != "Example" || version != "v3" {
					t.Fatalf("unexpected target %s/%s", id, version)
				}
				return nil
			}
			s.pendingVersion = &versionPublication{OperationID: "operation", ComponentID: "Example", Version: "v3", Context: json.RawMessage(`{"componentId":"Example","version":"v3"}`)}
			if calls != 0 || s.state.PublishedVersion != nil {
				t.Fatal("published before completion")
			}
			s.event(packet{Method: "turn/completed", Params: json.RawMessage(`{"threadId":"thread","turn":{"id":"other","status":"completed"}}`)})
			if calls != 0 || s.pendingVersion == nil {
				t.Fatal("unrelated turn published the draft")
			}
			data, _ := json.Marshal(map[string]any{"threadId": "thread", "turn": map[string]string{"id": "turn", "status": status}})
			s.event(packet{Method: "turn/completed", Params: data})
			if status == "completed" {
				if calls != 1 || s.state.PublishedVersion == nil {
					t.Fatal("successful version not published")
				}
			} else if calls != 0 || s.state.PublishedVersion != nil {
				t.Fatal("unsuccessful version published")
			}
			s.event(packet{Method: "turn/completed", Params: data})
			if calls > 1 {
				t.Fatal("duplicate completion published twice")
			}
		})
	}
}

func TestVersionPublicationFailureIsVisible(t *testing.T) {
	s := New(t.TempDir(), "codex")
	s.publishVersion = func(string, string) error { return errors.New("index changed") }
	s.pendingVersion = &versionPublication{ComponentID: "Example", Version: "v3"}
	s.event(packet{Method: "turn/completed", Params: json.RawMessage(`{"turn":{"status":"completed"}}`)})
	if s.state.PublishedVersion != nil || s.state.Error == "" {
		t.Fatal("publication failure was hidden")
	}
}

func TestPublicationActivatesOwnerAndUpdatesItsNextExpectation(t *testing.T) {
	root := t.TempDir()
	put := func(name, data string) {
		t.Helper()
		filename := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(filename), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filename, []byte(data), 0644); err != nil {
			t.Fatal(err)
		}
	}
	config, err := os.ReadFile("../../../mitoderm_fr/src/app/config/project.json")
	if err != nil {
		t.Fatal(err)
	}
	put("src/app/config/project.json", string(config))
	file := "src/app/pages/Test/v1/Page/components-list.json"
	put(file, `[{"key":"first","componentId":"Example","version":"v1"},{"key":"second","componentId":"Example","version":"v1"}]`)
	s := New(root, "codex")
	s.publishVersion = func(string, string) error { return nil }
	expected := "v1"
	s.pendingVersion = &versionPublication{ComponentID: "Example", SourceVersion: "v1", Version: "v2", Placement: &componentbuilder.PlacementTarget{SourceFile: file, BlockKey: "first", ExpectedVersion: &expected}, Context: json.RawMessage(`{"componentId":"Example","version":"v2"}`)}
	s.event(packet{Method: "turn/completed", Params: json.RawMessage(`{"turn":{"status":"completed"}}`)})
	if s.state.PublishedVersion == nil {
		t.Fatal(s.state.Error)
	}
	data, _ := os.ReadFile(filepath.Join(root, file))
	if strings.Count(string(data), `"v2"`) != 1 {
		t.Fatal(string(data))
	}
	if !strings.Contains(string(s.state.PublishedVersion.Context), `"expectedVersion":"v2"`) {
		t.Fatal(string(s.state.PublishedVersion.Context))
	}
}
