package componentbuilder

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPlacementVisibilityAndRemovalAreLocal(t *testing.T) {
	root := configuredManagementFixture(t)
	file := "workspace/screens/Catalog/v1/components-list.json"
	original := `[{"key":"first","componentId":"component_old","version":"v1","props":{"keep":true},"extra":7},{"key":"second","componentId":"component_old","version":"v1"}]`
	writeBuilderFile(t, root, file, original)
	other := "workspace/screens/Other/v1/components-list.json"
	writeBuilderFile(t, root, other, original)
	defaults, _ := os.ReadFile(filepath.Join(root, "settings/defaults.json"))
	h := NewHandler(root)
	call := func(method, fields string) *httptest.ResponseRecorder {
		t.Helper()
		w := httptest.NewRecorder()
		h.PlacementHTTP(w, httptest.NewRequest(method, "/placements", strings.NewReader(`{"componentId":"component_old","placement":{"sourceFile":"`+file+`","blockKey":"first","expectedVersion":"v1"},`+fields+`}`)))
		return w
	}
	for _, step := range []struct {
		method, fields  string
		hidden, deleted bool
	}{
		{"PATCH", `"expectedHidden":false,"hidden":true`, true, false},
		{"PATCH", `"expectedHidden":true,"hidden":false`, false, false},
		{"DELETE", `"expectedHidden":false`, false, true},
	} {
		w := call(step.method, step.fields)
		if w.Code != 200 {
			t.Fatal(w.Code, w.Body.String())
		}
		data, _ := os.ReadFile(filepath.Join(root, file))
		var blocks []map[string]any
		if err := json.Unmarshal(data, &blocks); err != nil {
			t.Fatal(err)
		}
		if step.deleted {
			if len(blocks) != 1 || blocks[0]["key"] != "second" {
				t.Fatal(string(data))
			}
		} else if len(blocks) != 2 || blocks[0]["hidden"] != step.hidden || blocks[0]["extra"] != float64(7) || blocks[0]["props"].(map[string]any)["keep"] != true {
			t.Fatal(string(data))
		}
		unchanged, _ := os.ReadFile(filepath.Join(root, other))
		if string(unchanged) != original {
			t.Fatal("changed another page")
		}
		unchanged, _ = os.ReadFile(filepath.Join(root, "settings/defaults.json"))
		if string(unchanged) != string(defaults) {
			t.Fatal("changed recommendation")
		}
		if _, err := os.Stat(filepath.Join(root, "workspace/blocks/component_old/v1/Component.tsx")); err != nil {
			t.Fatal("deleted component", err)
		}
	}
}

func TestPlacementRejectsStaleOrInvalidRequestsWithoutWriting(t *testing.T) {
	for _, tc := range []struct {
		name, method, body string
		status             int
	}{
		{"version conflict", "PATCH", `"expectedHidden":false,"hidden":true,"placement":{"sourceFile":"workspace/screens/Catalog/v1/components-list.json","blockKey":"position","expectedVersion":"v9"}`, 409},
		{"visibility conflict", "PATCH", `"expectedHidden":true,"hidden":false`, 409},
		{"missing block", "DELETE", `"expectedHidden":false,"placement":{"sourceFile":"workspace/screens/Catalog/v1/components-list.json","blockKey":"missing","expectedVersion":"v1"}`, 409},
		{"other component", "DELETE", `"expectedHidden":false,"componentId":"Other"`, 409},
		{"traversal", "DELETE", `"expectedHidden":false,"placement":{"sourceFile":"../outside.json","blockKey":"position","expectedVersion":"v1"}`, 409},
		{"missing hidden", "PATCH", `"expectedHidden":false`, 400},
		{"missing expected", "DELETE", `"hidden":true`, 400},
		{"wrong type", "PATCH", `"expectedHidden":false,"hidden":"true"`, 400},
		{"unknown field", "DELETE", `"expectedHidden":false,"extra":true`, 400},
		{"method", "POST", `"expectedHidden":false`, 405},
	} {
		t.Run(tc.name, func(t *testing.T) {
			root := configuredManagementFixture(t)
			file := "workspace/screens/Catalog/v1/components-list.json"
			before, _ := os.ReadFile(filepath.Join(root, file))
			request := map[string]any{"componentId": "component_old", "placement": map[string]any{"sourceFile": file, "blockKey": "position", "expectedVersion": "v1"}}
			var extra map[string]any
			if err := json.Unmarshal([]byte("{"+tc.body+"}"), &extra); err != nil {
				t.Fatal(err)
			}
			for k, v := range extra {
				request[k] = v
			}
			body, _ := json.Marshal(request)
			w := httptest.NewRecorder()
			NewHandler(root).PlacementHTTP(w, httptest.NewRequest(tc.method, "/placements", strings.NewReader(string(body))))
			if w.Code != tc.status {
				t.Fatal(w.Code, w.Body.String())
			}
			after, _ := os.ReadFile(filepath.Join(root, file))
			if string(before) != string(after) {
				t.Fatal("failed request changed composition")
			}
		})
	}
}

func TestPlacementRejectsAmbiguousKeysAndSymlinks(t *testing.T) {
	root := configuredManagementFixture(t)
	file := "workspace/screens/Catalog/v1/components-list.json"
	duplicate := `[{"key":"same","componentId":"component_old"},{"key":"same","componentId":"component_old"}]`
	writeBuilderFile(t, root, file, duplicate)
	expected := ""
	target := PlacementTarget{SourceFile: file, BlockKey: "same", ExpectedVersion: &expected}
	if err := changePlacement(root, target, "component_old", false, nil); err == nil {
		t.Fatal("ambiguous deletion accepted")
	}
	data, _ := os.ReadFile(filepath.Join(root, file))
	if string(data) != duplicate {
		t.Fatal("ambiguous deletion changed file")
	}
	link := "workspace/screens/Linked/v1/components-list.json"
	if err := os.MkdirAll(filepath.Dir(filepath.Join(root, link)), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(filepath.Join(root, file), filepath.Join(root, link)); err != nil {
		t.Fatal(err)
	}
	target.SourceFile = link
	if err := changePlacement(root, target, "component_old", false, nil); err == nil {
		t.Fatal("symlink accepted")
	}
}

func TestPlacementWithoutAssignedVersionCanBeHiddenAndRemovedToEmptyList(t *testing.T) {
	root := configuredManagementFixture(t)
	file := "workspace/screens/Catalog/v1/components-list.json"
	writeBuilderFile(t, root, file, `[{"key":"only","componentId":"component_old","props":{"id":"keep"}}]`)
	expected := ""
	target := PlacementTarget{SourceFile: file, BlockKey: "only", ExpectedVersion: &expected}
	hidden := true
	if err := changePlacement(root, target, "component_old", false, &hidden); err != nil {
		t.Fatal(err)
	}
	if err := changePlacement(root, target, "component_old", true, nil); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(filepath.Join(root, file))
	if err != nil || strings.TrimSpace(string(data)) != "[]" {
		t.Fatal(string(data), err)
	}
}
