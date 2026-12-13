package componentbuilder

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

const moveList = "workspace/screens/Catalog/v1/components-list.json"
const moveOriginal = `[{"key":"first","componentId":"component_old","version":"v1","props":{"id":"keep"},"extra":9007199254740993},{"key":"second","componentId":"component_old","hidden":true},{"key":"last","componentId":"Other"}]`

func moveBody() map[string]any {
	return map[string]any{"componentId": "component_old", "placement": map[string]any{"sourceFile": moveList, "blockKey": "first", "expectedVersion": "v1"}, "expectedHidden": false, "expectedOrder": []string{"first", "second", "last"}, "direction": "down"}
}

func callMove(root, method string, body map[string]any) *httptest.ResponseRecorder {
	data, _ := json.Marshal(body)
	w := httptest.NewRecorder()
	NewHandler(root).MovePlacementHTTP(w, httptest.NewRequest(method, "/placements/move", bytes.NewReader(data)))
	return w
}

func TestMovePlacementSwapsOnlyAdjacentSlotsAndPersists(t *testing.T) {
	root := configuredManagementFixture(t)
	writeBuilderFile(t, root, moveList, moveOriginal)
	other := "workspace/screens/Other/v1/components-list.json"
	writeBuilderFile(t, root, other, moveOriginal)
	defaults, _ := os.ReadFile(filepath.Join(root, "settings/defaults.json"))
	body := moveBody()
	for _, direction := range []string{"down", "up"} {
		body["direction"] = direction
		w := callMove(root, "PATCH", body)
		if w.Code != 200 {
			t.Fatal(w.Code, w.Body.String())
		}
		var result struct {
			SourceFile, BlockKey, ComponentID, Direction string
			Order                                        []string
		}
		if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil {
			t.Fatal(err)
		}
		want := []string{"second", "first", "last"}
		if direction == "up" {
			want = []string{"first", "second", "last"}
		}
		if result.SourceFile != moveList || result.BlockKey != "first" || result.ComponentID != "component_old" || result.Direction != direction || !reflect.DeepEqual(result.Order, want) {
			t.Fatal(w.Body.String())
		}
		data, _ := os.ReadFile(filepath.Join(root, moveList))
		var blocks, original []json.RawMessage
		_ = json.Unmarshal(data, &blocks)
		_ = json.Unmarshal([]byte(moveOriginal), &original)
		if direction == "down" {
			original[0], original[1] = original[1], original[0]
		}
		for i := range original {
			var got, expected bytes.Buffer
			_ = json.Compact(&got, blocks[i])
			_ = json.Compact(&expected, original[i])
			if got.String() != expected.String() {
				t.Fatalf("slot changed: %s", blocks[i])
			}
		}
		body["expectedOrder"] = result.Order
	}
	for file, want := range map[string]string{other: moveOriginal, "settings/defaults.json": string(defaults)} {
		data, _ := os.ReadFile(filepath.Join(root, file))
		if string(data) != want {
			t.Fatalf("changed %s", file)
		}
	}
	// Hidden slots without an explicitly assigned version can also move.
	body["placement"] = map[string]any{"sourceFile": moveList, "blockKey": "second", "expectedVersion": ""}
	body["expectedHidden"] = true
	if w := callMove(root, "PATCH", body); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
}

func TestMovePlacementRejectsInvalidOrStaleRequestsWithoutWriting(t *testing.T) {
	for _, tc := range []struct {
		name   string
		status int
		change func(map[string]any)
	}{
		{"direction", 400, func(b map[string]any) { b["direction"] = "left" }},
		{"missing order", 400, func(b map[string]any) { delete(b, "expectedOrder") }},
		{"missing version", 400, func(b map[string]any) { delete(b["placement"].(map[string]any), "expectedVersion") }},
		{"missing visibility", 400, func(b map[string]any) { delete(b, "expectedHidden") }},
		{"unknown field", 400, func(b map[string]any) { b["extra"] = true }},
		{"wrong type", 400, func(b map[string]any) { b["expectedOrder"] = "first" }},
		{"stale order", 409, func(b map[string]any) { b["expectedOrder"] = []string{"second", "first", "last"} }},
		{"missing neighbour", 409, func(b map[string]any) { b["expectedOrder"] = []string{"first", "last"} }},
		{"stale version", 409, func(b map[string]any) { b["placement"].(map[string]any)["expectedVersion"] = "v9" }},
		{"stale visibility", 409, func(b map[string]any) { b["expectedHidden"] = true }},
		{"stale component", 409, func(b map[string]any) { b["componentId"] = "Other" }},
		{"missing block", 409, func(b map[string]any) { b["placement"].(map[string]any)["blockKey"] = "missing" }},
		{"first up", 409, func(b map[string]any) { b["direction"] = "up" }},
		{"last down", 409, func(b map[string]any) {
			b["componentId"] = "Other"
			b["placement"] = map[string]any{"sourceFile": moveList, "blockKey": "last", "expectedVersion": ""}
		}},
		{"traversal", 409, func(b map[string]any) { b["placement"].(map[string]any)["sourceFile"] = "../outside.json" }},
		{"component list", 409, func(b map[string]any) {
			b["placement"].(map[string]any)["sourceFile"] = "workspace/blocks/component_old/v1/components-list.json"
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			root := configuredManagementFixture(t)
			writeBuilderFile(t, root, moveList, moveOriginal)
			body := moveBody()
			tc.change(body)
			w := callMove(root, "PATCH", body)
			if w.Code != tc.status {
				t.Fatal(w.Code, w.Body.String())
			}
			after, _ := os.ReadFile(filepath.Join(root, moveList))
			if string(after) != moveOriginal {
				t.Fatal("failed request wrote list")
			}
		})
	}
}

func TestMovePlacementRejectsAmbiguousListsSymlinksAndMalformedJSON(t *testing.T) {
	root := configuredManagementFixture(t)
	for _, list := range []string{`[]`, `null`, `[{"key":"first"},{"key":"first"},{"key":"last"}]`, `[{"key":"first"},{"key":"second"},{}]`} {
		writeBuilderFile(t, root, moveList, list)
		if w := callMove(root, "PATCH", moveBody()); w.Code != 409 {
			t.Fatal(w.Code, w.Body.String())
		}
		after, _ := os.ReadFile(filepath.Join(root, moveList))
		if string(after) != list {
			t.Fatal("invalid list changed")
		}
	}
	writeBuilderFile(t, root, moveList, moveOriginal)
	link := "workspace/screens/Linked/v1/components-list.json"
	if err := os.MkdirAll(filepath.Dir(filepath.Join(root, link)), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(filepath.Join(root, moveList), filepath.Join(root, link)); err != nil {
		t.Fatal(err)
	}
	body := moveBody()
	body["placement"].(map[string]any)["sourceFile"] = link
	if w := callMove(root, "PATCH", body); w.Code != 409 {
		t.Fatal(w.Code, w.Body.String())
	}
	if w := callMove(root, "POST", moveBody()); w.Code != 405 || w.Header().Get("Allow") != "PATCH" {
		t.Fatal(w.Code)
	}
	valid, _ := json.Marshal(moveBody())
	for _, body := range []string{`{`, string(valid) + ` {}`, `{"extra":"` + strings.Repeat("x", 65536) + `"}`} {
		w := httptest.NewRecorder()
		NewHandler(root).MovePlacementHTTP(w, httptest.NewRequest("PATCH", "/placements/move", strings.NewReader(body)))
		if w.Code != 400 {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	after, _ := os.ReadFile(filepath.Join(root, moveList))
	if string(after) != moveOriginal {
		t.Fatal("failed request wrote list")
	}
}
