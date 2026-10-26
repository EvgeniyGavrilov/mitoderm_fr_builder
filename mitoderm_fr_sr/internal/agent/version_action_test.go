package agent

import (
	"context"
	"encoding/json"
	"errors"
	"mitoderm.local/service/internal/promptcontext"
	"strings"
	"testing"
)

func TestVersionActionRunsBeforeContextAndRetargets(t *testing.T) {
	var order []string
	copy := func(id, source, operation string) (string, error) { order = append(order, "copy"); return "v3", nil }
	resolve := func(_ context.Context, text string) (promptcontext.Prepared, error) {
		order = append(order, "context")
		if strings.Contains(text, "[copy_version]") {
			t.Fatal("action was not resolved")
		}
		return promptcontext.Prepared{Prompt: text}, nil
	}
	action := &versionAction{OperationID: "test-operation", ComponentID: "Example", SourceVersion: "v2"}
	raw := json.RawMessage(`{"componentId":"Example","version":"v2","prompts":["Three.js"]}`)
	prepared, updated, err := prepareWithVersionAction(context.Background(), "[copy_version] [copy_version] task", raw, action, copy, resolve)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Join(order, ",") != "copy,context" || !strings.Contains(prepared.Prompt, "Example/v3") {
		t.Fatal(order, prepared.Prompt)
	}
	var target map[string]any
	json.Unmarshal(updated, &target)
	if target["version"] != "v3" || target["componentPath"] != "Example/v3" {
		t.Fatal(string(updated))
	}
}

func TestCopyFailureStopsAllFurtherOperations(t *testing.T) {
	called := false
	_, _, err := prepareWithVersionAction(context.Background(), "[copy_version]", json.RawMessage(`{"componentId":"Example","version":"v1"}`), &versionAction{ComponentID: "Example", SourceVersion: "v1"}, func(string, string, string) (string, error) { return "", errors.New("copy failed") }, func(context.Context, string) (promptcontext.Prepared, error) {
		called = true
		return promptcontext.Prepared{}, nil
	})
	if err == nil || called {
		t.Fatal(err, called)
	}
}

func TestActionRequiresMatchingComponentContext(t *testing.T) {
	called := false
	_, _, err := prepareWithVersionAction(context.Background(), "[copy_version]", json.RawMessage(`{"componentId":"Other","version":"v1"}`), &versionAction{ComponentID: "Example", SourceVersion: "v1"}, func(string, string, string) (string, error) { called = true; return "v2", nil }, nil)
	if err == nil || called {
		t.Fatal(err, called)
	}
}

func TestPageActionUsesPageContextAndConfiguredDestination(t *testing.T) {
	action := &versionAction{Kind: "page", EntityID: "Home", SourceVersion: "v1", OperationID: "operation"}
	raw := json.RawMessage(`{"kind":"page","entityId":"Home","entityPath":"Home/v1","version":"v1","guidelinePath":"custom/screens/GUIDELINES.md","prompts":[]}`)
	prepared, updated, err := prepareWithVersionAction(context.Background(), "[copy_version] task", raw, action, func(id, source, operation string) (string, error) { return "v2", nil }, func(_ context.Context, text string) (promptcontext.Prepared, error) {
		return promptcontext.Prepared{Prompt: text}, nil
	})
	if err != nil || !strings.Contains(string(updated), `"entityPath":"Home/v2"`) || !strings.Contains(prepared.Prompt, "custom/screens/Home/v2") || strings.Contains(prepared.Prompt, "src/app/components") {
		t.Fatal(prepared, string(updated), err)
	}
	action.Kind = "component"
	_, _, err = prepareWithVersionAction(context.Background(), "[copy_version]", raw, action, nil, nil)
	if err == nil {
		t.Fatal("wrong entity kind accepted")
	}
}
