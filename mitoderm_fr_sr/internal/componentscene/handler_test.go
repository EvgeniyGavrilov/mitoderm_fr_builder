package componentscene

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func fixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	config, err := os.ReadFile("../../../mitoderm_fr/src/app/config/project.json")
	if err != nil {
		t.Fatal(err)
	}
	for name, data := range map[string][]byte{"src/app/config/project.json": config, "src/app/components/Example/identity.json": []byte(`{"id":"Example"}`), "src/app/components/Example/v1/Component.tsx": []byte("export {};")} {
		p := filepath.Join(root, name)
		os.MkdirAll(filepath.Dir(p), 0755)
		if e := os.WriteFile(p, data, 0644); e != nil {
			t.Fatal(e)
		}
	}
	return root
}
func patch(t *testing.T, h *Handler, id string, doc, expected any) *httptest.ResponseRecorder {
	t.Helper()
	data, _ := json.Marshal(map[string]any{"componentId": id, "version": "v1", "document": doc, "expected": expected})
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("PATCH", "/api/components/scene", bytes.NewReader(data)))
	return w
}
func TestScenePersistsPortableDataAndRejectsConcurrentOverwrite(t *testing.T) {
	root := fixture(t)
	h := NewHandler(root)
	doc := json.RawMessage(`{"version":2,"objects":[{"id":"asset-product","kind":"box","name":"Product","settings":{"x":3}}],"cameraViews":{},"timeline":{"version":2,"anchors":[],"tracks":[],"presets":[],"objects":{}}}`)
	w := patch(t, h, "Example", doc, nil)
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	name := filepath.Join(root, "src/app/components/Example/v1/scene.json")
	before, err := os.ReadFile(name)
	if err != nil || !equivalent(before, doc) {
		t.Fatal("scene not saved", err)
	}
	w = patch(t, h, "Example", json.RawMessage(`{"version":2,"objects":[]}`), nil)
	if w.Code != 409 {
		t.Fatal("stale save accepted", w.Code)
	}
	after, _ := os.ReadFile(name)
	if !bytes.Equal(before, after) {
		t.Fatal("conflict changed file")
	}
	get := httptest.NewRecorder()
	h.ServeHTTP(get, httptest.NewRequest("GET", "/?componentId=Example&version=v1", nil))
	if get.Code != 200 {
		t.Fatal(get.Code)
	}
	// The scene moves together with the component, with no browser namespace involved.
	os.Rename(filepath.Join(root, "src/app/components/Example"), filepath.Join(root, "src/app/components/Renamed"))
	os.WriteFile(filepath.Join(root, "src/app/components/Renamed/identity.json"), []byte(`{"id":"Renamed"}`), 0644)
	w = patch(t, h, "Renamed", doc, doc)
	if w.Code != 200 {
		t.Fatal("renamed scene not found", w.Code)
	}
}
func TestSceneRejectsTraversalAndSymlinks(t *testing.T) {
	root := fixture(t)
	h := NewHandler(root)
	doc := json.RawMessage(`{"version":2,"objects":[]}`)
	if patch(t, h, "../Example", doc, nil).Code != 400 {
		t.Fatal("traversal accepted")
	}
	outside := filepath.Join(t.TempDir(), "scene.json")
	os.WriteFile(outside, []byte(`{}`), 0644)
	os.Symlink(outside, filepath.Join(root, "src/app/components/Example/v1/scene.json"))
	if patch(t, h, "Example", doc, nil).Code != 400 {
		t.Fatal("symlink accepted")
	}
	data, _ := os.ReadFile(outside)
	if string(data) != "{}" {
		t.Fatal("outside file changed")
	}
}
