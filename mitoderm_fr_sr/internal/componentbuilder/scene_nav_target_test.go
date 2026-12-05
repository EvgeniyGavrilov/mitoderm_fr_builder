package componentbuilder

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

const navList = `[{"key":"menu","componentId":"SceneNavMenu","version":"v2","label":"keep","props":{"id":"nav","other":{"n":9007199254740993},"items":[{"id":"first","name":"Первый","selector":"#old","extra":true},{"id":"second","name":"Второй","selector":"#two"}]},"sceneReadiness":{"componentId":"Video","version":"v3"}},{"key":"other","componentId":"SceneNavMenu","version":"v2","props":{"items":[{"id":"first","name":"Другой","selector":"#other"}]}},{"key":"neighbor","componentId":"Hero","props":{"url":"/keep"}}]`

func navFixture(t *testing.T) (string, string, *Handler) {
	t.Helper()
	root := configuredManagementFixture(t)
	file := "workspace/screens/Catalog/v1/components-list.json"
	writeBuilderFile(t, root, file, navList)
	return root, file, NewHandler(root)
}
func navPatch(h *Handler, file string, expectedSelector string, changes map[string]any) *httptest.ResponseRecorder {
	req := map[string]any{"componentId": "SceneNavMenu", "placement": map[string]any{"sourceFile": file, "blockKey": "menu", "expectedVersion": "v2"}, "expectedSelector": expectedSelector, "itemId": "first", "selector": "#new"}
	for k, v := range changes {
		req[k] = v
	}
	data, _ := json.Marshal(req)
	w := httptest.NewRecorder()
	h.SceneNavTargetHTTP(w, httptest.NewRequest("PATCH", "/", bytes.NewReader(data)))
	return w
}
func TestSceneNavAssignmentPreservesCompositionAndRestores(t *testing.T) {
	root, file, h := navFixture(t)
	if w := navPatch(h, file, "#old", nil); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	data, _ := os.ReadFile(filepath.Join(root, file))
	want := strings.Replace(navList, `"selector":"#old"`, `"selector":"#new"`, 1)
	var gotJSON, wantJSON any
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.UseNumber()
	_ = dec.Decode(&gotJSON)
	dec = json.NewDecoder(strings.NewReader(want))
	dec.UseNumber()
	_ = dec.Decode(&wantJSON)
	g, _ := json.Marshal(gotJSON)
	w, _ := json.Marshal(wantJSON)
	if !bytes.Equal(g, w) {
		t.Fatalf("unrelated fields changed: %s", data)
	}
	if w := navPatch(NewHandler(root), file, "#new", map[string]any{"selector": "[id=\"replacement\"]"}); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	if w := navPatch(h, file, "#old", nil); w.Code != 409 {
		t.Fatal("stale save accepted", w.Code)
	}

}
func TestSceneNavRejectsInvalidAndStaleWithoutWriting(t *testing.T) {
	for _, tc := range []struct {
		name   string
		patch  map[string]any
		status int
	}{
		{"traversal", map[string]any{"placement": map[string]any{"sourceFile": "../outside.json", "blockKey": "menu", "expectedVersion": "v2"}}, 400},
		{"component list", map[string]any{"placement": map[string]any{"sourceFile": "workspace/blocks/Example/v1/components-list.json", "blockKey": "menu", "expectedVersion": "v2"}}, 400},
		{"version changed", map[string]any{"placement": map[string]any{"sourceFile": "workspace/screens/Catalog/v1/components-list.json", "blockKey": "menu", "expectedVersion": "v1"}}, 409},
		{"missing expected version", map[string]any{"placement": map[string]any{"sourceFile": "workspace/screens/Catalog/v1/components-list.json", "blockKey": "menu"}}, 400},
		{"wrong component", map[string]any{"componentId": "Hero"}, 400},
		{"missing item", map[string]any{"itemId": "gone"}, 409},
		{"null selector", map[string]any{"selector": nil}, 422},
		{"empty selector", map[string]any{"selector": " "}, 422},
		{"long selector", map[string]any{"selector": strings.Repeat("x", 301)}, 422},
		{"control characters", map[string]any{"selector": "#x\n"}, 422},
		{"missing expectation", map[string]any{"expectedSelector": nil}, 400},
		{"extra field", map[string]any{"navigation": true}, 400},
	} {
		t.Run(tc.name, func(t *testing.T) {
			root, file, h := navFixture(t)
			w := navPatch(h, file, "#old", tc.patch)
			if w.Code != tc.status {
				t.Fatal(w.Code, w.Body.String())
			}
			data, _ := os.ReadFile(filepath.Join(root, file))
			if string(data) != navList {
				t.Fatal("invalid request wrote data")
			}
		})
	}
}
func TestSceneNavPreservesNeighborChangesAndRejectsConcurrentWriters(t *testing.T) {
	root, file, _ := navFixture(t)
	writeBuilderFile(t, root, file, strings.Replace(navList, "/keep", "/edited", 1))
	var wg sync.WaitGroup
	out := make(chan int, 8)
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func() { defer wg.Done(); out <- navPatch(NewHandler(root), file, "#old", nil).Code }()
	}
	wg.Wait()
	close(out)
	counts := map[int]int{}
	for code := range out {
		counts[code]++
	}
	if counts[200] != 1 || counts[409] != 7 {
		t.Fatal(counts)
	}
	data, _ := os.ReadFile(filepath.Join(root, file))
	if !bytes.Contains(data, []byte("/edited")) {
		t.Fatal("neighbor edit lost")
	}

}
func TestSceneNavRejectsSymlinksAndAmbiguousOwners(t *testing.T) {
	for _, kind := range []string{"symlink", "duplicate block", "duplicate item", "null name", "null selector"} {
		t.Run(kind, func(t *testing.T) {
			root, file, h := navFixture(t)
			data := navList
			switch kind {
			case "symlink":
				other := filepath.Join(root, "outside.json")
				if err := os.WriteFile(other, []byte(navList), 0644); err != nil {
					t.Fatal(err)
				}
				if err := os.Remove(filepath.Join(root, file)); err != nil {
					t.Fatal(err)
				}
				if err := os.Symlink(other, filepath.Join(root, file)); err != nil {
					t.Fatal(err)
				}
			case "duplicate block":
				data = strings.Replace(navList, `"key":"other"`, `"key":"menu"`, 1)
				writeBuilderFile(t, root, file, data)
			case "null name":
				data = strings.Replace(navList, `"name":"Первый"`, `"name":null`, 1)
				writeBuilderFile(t, root, file, data)
			case "null selector":
				data = strings.Replace(navList, `"selector":"#old"`, `"selector":null`, 1)
				writeBuilderFile(t, root, file, data)
			case "duplicate item":
				data = strings.Replace(navList, `"id":"second"`, `"id":"first"`, 1)
				writeBuilderFile(t, root, file, data)
			}
			if w := navPatch(h, file, "#old", nil); w.Code < 400 {
				t.Fatal(w.Code)
			}
			after, _ := os.ReadFile(filepath.Join(root, file))
			if string(after) != data {
				t.Fatal("rewrote ambiguous file")
			}
		})
	}
}

func TestSceneNavAddsAndRenamesItems(t *testing.T) {
	root, file, h := navFixture(t)
	add := navPatch(h, file, "", map[string]any{
		"operation": "add", "itemId": "third", "name": "Третий", "expectedSelector": nil, "selector": nil,
	})
	if add.Code != 200 {
		t.Fatal(add.Code, add.Body.String())
	}
	type block struct {
		Label string `json:"label"`
		Props struct {
			Other json.RawMessage `json:"other"`
			Items []struct {
				ID, Name, Selector string
				Extra              bool
			}
		}
	}
	readBlocks := func() []block {
		data, _ := os.ReadFile(filepath.Join(root, file))
		var blocks []block
		if err := json.Unmarshal(data, &blocks); err != nil {
			t.Fatal(err)
		}
		return blocks
	}
	blocks := readBlocks()
	if len(blocks[0].Props.Items) != 3 || blocks[0].Props.Items[2].ID != "third" || blocks[0].Props.Items[2].Name != "Третий" || blocks[0].Props.Items[2].Selector != "" {
		t.Fatalf("item not appended: %+v", blocks[0].Props.Items)
	}
	var other map[string]json.RawMessage
	if err := json.Unmarshal(blocks[0].Props.Other, &other); err != nil {
		t.Fatal(err)
	}
	if blocks[0].Label != "keep" || string(other["n"]) != "9007199254740993" || !blocks[0].Props.Items[0].Extra {
		t.Fatalf("add changed unrelated fields: label=%q other=%s items=%+v", blocks[0].Label, blocks[0].Props.Other, blocks[0].Props.Items)
	}
	before, _ := os.ReadFile(filepath.Join(root, file))
	duplicate := navPatch(h, file, "", map[string]any{
		"operation": "add", "itemId": "third", "name": "Дубликат", "expectedSelector": nil, "selector": nil,
	})
	if duplicate.Code != 409 || !strings.Contains(duplicate.Body.String(), "item_conflict") {
		t.Fatal(duplicate.Code, duplicate.Body.String())
	}
	after, _ := os.ReadFile(filepath.Join(root, file))
	if !bytes.Equal(before, after) {
		t.Fatal("duplicate item changed the file")
	}
	rename := navPatch(h, file, "", map[string]any{
		"operation": "rename", "itemId": "first", "expectedName": "Первый", "name": "Обновлённый", "expectedSelector": nil, "selector": nil,
	})
	if rename.Code != 200 {
		t.Fatal(rename.Code, rename.Body.String())
	}
	blocks = readBlocks()
	if blocks[0].Props.Items[0].Name != "Обновлённый" || blocks[0].Props.Items[0].Selector != "#old" || len(blocks[0].Props.Items) != 3 {
		t.Fatalf("rename changed the wrong data: %+v", blocks[0].Props.Items[0])
	}
	before, _ = os.ReadFile(filepath.Join(root, file))
	stale := navPatch(h, file, "", map[string]any{
		"operation": "rename", "itemId": "first", "expectedName": "Первый", "name": "Конфликт", "expectedSelector": nil, "selector": nil,
	})
	if stale.Code != 409 || !strings.Contains(stale.Body.String(), "name_conflict") {
		t.Fatal(stale.Code, stale.Body.String())
	}
	after, _ = os.ReadFile(filepath.Join(root, file))
	if !bytes.Equal(before, after) {
		t.Fatal("stale rename changed the file")
	}
}

func TestSceneNavRejectsInvalidItemNames(t *testing.T) {
	for _, name := range []string{"", " ", "строка\n", strings.Repeat("ё", 181)} {
		root, file, h := navFixture(t)
		w := navPatch(h, file, "", map[string]any{
			"operation": "add", "itemId": "third", "name": name, "expectedSelector": nil, "selector": nil,
		})
		if w.Code != 400 {
			t.Fatalf("name %q: got %d %s", name, w.Code, w.Body.String())
		}
		data, _ := os.ReadFile(filepath.Join(root, file))
		if string(data) != navList {
			t.Fatal("invalid name wrote data")
		}
	}
}

func TestSceneNavSceneSelectorsSaveClearAndDetectConflicts(t *testing.T) {
	root, file, h := navFixture(t)
	type block struct {
		Props struct {
			SceneSelector *string `json:"sceneSelector"`
			Items         []map[string]json.RawMessage
		}
	}
	readBlocks := func() []block {
		data, _ := os.ReadFile(filepath.Join(root, file))
		var blocks []block
		if err := json.Unmarshal(data, &blocks); err != nil {
			t.Fatal(err)
		}
		return blocks
	}
	sceneChanges := func(operation, itemID, expected, next string) map[string]any {
		return map[string]any{"operation": operation, "itemId": itemID, "expectedSceneSelector": expected, "sceneSelector": next, "expectedSelector": nil, "selector": nil}
	}
	if w := navPatch(h, file, "", sceneChanges("scene", "first", "", "#item-scene")); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	if w := navPatch(h, file, "", sceneChanges("menu-scene", "", "", "#shared-scene")); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	blocks := readBlocks()
	if string(blocks[0].Props.Items[0]["sceneSelector"]) != `"#item-scene"` || blocks[0].Props.SceneSelector == nil || *blocks[0].Props.SceneSelector != "#shared-scene" {
		t.Fatalf("scene selectors not saved: %+v", blocks[0].Props)
	}
	before, _ := os.ReadFile(filepath.Join(root, file))
	if w := navPatch(h, file, "", sceneChanges("menu-scene", "", "#stale", "#other")); w.Code != 409 || !strings.Contains(w.Body.String(), "scene_selector_conflict") {
		t.Fatal(w.Code, w.Body.String())
	}
	after, _ := os.ReadFile(filepath.Join(root, file))
	if !bytes.Equal(before, after) {
		t.Fatal("stale scene selector changed the file")
	}
	if w := navPatch(h, file, "", sceneChanges("scene", "first", "#item-scene", "")); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	if w := navPatch(h, file, "", sceneChanges("menu-scene", "", "#shared-scene", "")); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	blocks = readBlocks()
	if _, ok := blocks[0].Props.Items[0]["sceneSelector"]; ok || blocks[0].Props.SceneSelector != nil {
		t.Fatal("clearing scene selectors left fields behind")
	}
}
