package agent

import (
	"bytes"
	"context"
	"encoding/json"
	"mitoderm.local/service/internal/promptcontext"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestInterruptedVersionKeepsItsTargetAndOriginalContext(t *testing.T) {
	s := New(t.TempDir(), "codex")
	draft := &versionPublication{OperationID: "operation", ComponentID: "Example", SourceVersion: "v2", Version: "v3", Context: json.RawMessage(`{"componentId":"Example","version":"v3","componentPath":"Example/v3","prompts":["Three.js"],"preparedVersion":{"operationId":"operation","sourceVersion":"v2"}}`), Prompt: "Create an animated menu", Files: []promptcontext.File{{ID: "image", Path: "/local/reference.png"}}}
	s.pendingVersion = draft
	s.completeVersion("interrupted", false)
	if s.state.PublishedVersion != nil || s.draftVersion == nil {
		t.Fatal("interruption discarded the draft")
	}
	prepared, updated, err := prepareDraftContinuation(context.Background(), "Add a search field", json.RawMessage(`{"componentId":"Example","version":"v2","prompts":["Radix"]}`), s.draftVersion, func(_ context.Context, text string) (promptcontext.Prepared, error) {
		return promptcontext.Prepared{Prompt: text}, nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(prepared.Prompt, "Create an animated menu") || !strings.Contains(prepared.Prompt, "Add a search field") || len(prepared.Files) != 1 {
		t.Fatal(prepared)
	}
	var target struct {
		Version string
		Prompts []string
	}
	_ = json.Unmarshal(updated, &target)
	if target.Version != "v3" || strings.Join(target.Prompts, ",") != "Three.js,Radix" {
		t.Fatal(string(updated))
	}
	calls := 0
	s.publishVersion = func(id, version string) error {
		calls++
		if id != "Example" || version != "v3" {
			t.Fatal(id, version)
		}
		return nil
	}
	continuation := *s.draftVersion
	continuation.Context = updated
	s.pendingVersion = &continuation
	s.completeVersion("completed", false)
	if calls != 1 || s.state.PublishedVersion == nil || s.draftVersion != nil || s.state.PreparedVersion != nil {
		t.Fatal("resumed draft was not published")
	}
	if strings.Contains(string(s.state.PublishedVersion.Context), "preparedVersion") {
		t.Fatal("published context still marked as a draft")
	}
}
func TestDraftDoesNotMatchOtherVersionsOrPlacements(t *testing.T) {
	draft := &versionPublication{ComponentID: "Example", SourceVersion: "v2", Version: "v3", Context: json.RawMessage(`{"componentId":"Example","version":"v3","owner":{"sourceFile":"page.json","blockKey":"first"}}`)}
	for _, raw := range []string{`{"componentId":"Other","version":"v2"}`, `{"componentId":"Example","version":"v4"}`, `{"componentId":"Example","version":"v2","owner":{"sourceFile":"page.json","blockKey":"second"}}`} {
		if matchesDraft(json.RawMessage(raw), draft) {
			t.Fatal("unrelated context matched", raw)
		}
	}
}

// Проверяем настоящий startTurn и fake app-server без отправки запросов модели.
func TestStartTurnResumesStoppedDraftAndPublishesSameVersion(t *testing.T) {
	t.Setenv("MITODERM_TEST_CODEX", "1")
	executable, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	binary := filepath.Join(t.TempDir(), "codex")
	script := "#!/bin/sh\nexec '" + strings.ReplaceAll(executable, "'", "'\\''") + "' -test.run=^TestFakeCodexProcess$ \"$@\"\n"
	if err = os.WriteFile(binary, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	s := New(t.TempDir(), binary)
	s.home = t.TempDir()
	defer s.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err = s.connect(ctx); err != nil {
		t.Fatal(err)
	}
	original := json.RawMessage(`{"componentId":"Example","componentPath":"Example/v3","version":"v3","prompts":["Three.js"],"preparedVersion":{"operationId":"operation","sourceVersion":"v2"}}`)
	draft := &versionPublication{OperationID: "operation", ComponentID: "Example", SourceVersion: "v2", Version: "v3", Context: original, Prompt: "Original menu request"}
	published := 0
	s.mu.Lock()
	s.draftVersion = draft
	s.state.PreparedVersion = draft
	s.publishVersion = func(id, version string) error {
		published++
		if id != "Example" || version != "v3" {
			t.Fatal(id, version)
		}
		return nil
	}
	s.mu.Unlock()
	send := func(text, mode string) {
		t.Helper()
		request := map[string]any{"text": text}
		if mode == "selected" {
			request["context"] = map[string]any{"componentId": "Example", "version": "v2", "prompts": []string{"Radix"}}
		}
		if mode == "null" {
			request["context"] = nil
		}
		body, _ := json.Marshal(request)
		w := httptest.NewRecorder()
		s.startTurn(w, httptest.NewRequest("POST", "/api/agent/message", bytes.NewReader(body)))
		if w.Code != 200 {
			t.Fatal(w.Code, w.Body)
		}
		var response struct{ Context draftContext }
		if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil || response.Context.Version != "v3" {
			t.Fatal(w.Body, err)
		}
	}
	send("Add search", "selected")
	s.event(packet{Method: "turn/completed", Params: json.RawMessage(`{"turn":{"id":"fake-turn","status":"interrupted"}}`)})
	send("Make search compact", "absent")
	s.event(packet{Method: "turn/completed", Params: json.RawMessage(`{"turn":{"id":"fake-turn","status":"interrupted"}}`)})
	send("Use gold", "null")
	input, err := os.ReadFile(filepath.Join(s.home, "test-last-turn.json"))
	if err != nil {
		t.Fatal(err)
	}
	for _, part := range []string{"Original menu request", "Add search", "Make search compact", "Use gold", "Example/v3", "Three.js", "Radix"} {
		if !strings.Contains(string(input), part) {
			t.Fatal("missing accumulated context", part, string(input))
		}
	}
	s.event(packet{Method: "turn/completed", Params: json.RawMessage(`{"turn":{"id":"fake-turn","status":"completed"}}`)})
	s.mu.Lock()
	defer s.mu.Unlock()
	if published != 1 || s.state.PublishedVersion == nil || s.state.PublishedVersion.Version != "v3" {
		t.Fatal("draft was not published", s.state.Error)
	}
}
