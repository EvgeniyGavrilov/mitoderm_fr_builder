package componentareas

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestValidDocument(t *testing.T) {
	valid := `{"schemaVersion":1,"images":{"desktop":"a.webp","mobile":"b.webp"},"areas":[{"id":"a","href":"/product/a","desktop":[50,50,10,10],"mobile":[50,50,10,10],"label":{"en":"A","ru":"А","he":"א"}}]}`
	if !validDocument(json.RawMessage(valid)) {
		t.Fatal("valid rejected")
	}
	for _, value := range []string{`{}`, `{"schemaVersion":1,"images":{"desktop":"a","mobile":"b"},"areas":[{"id":"a","href":"//evil","desktop":[50,50,10,10],"mobile":[50,50,10,10],"label":{"en":"","ru":"","he":""}}]}`} {
		if validDocument(json.RawMessage(value)) {
			t.Fatal("invalid accepted", value)
		}
	}
}

func TestPersistenceAndConflict(t *testing.T) {
	root := t.TempDir()
	config, err := os.ReadFile("../../../mitoderm_fr/src/app/config/project.json")
	if err != nil {
		t.Fatal(err)
	}
	for name, data := range map[string][]byte{"src/app/config/project.json": config, "src/app/components/Example/identity.json": []byte(`{"id":"Example"}`), "src/app/components/Example/v1/Component.tsx": []byte("export {};")} {
		p := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(p), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, data, 0644); err != nil {
			t.Fatal(err)
		}
	}
	h := NewHandler(root)
	document := json.RawMessage(`{"schemaVersion":1,"images":{"desktop":"a.webp","mobile":"b.webp"},"areas":[]}`)
	request := func(id string, expected any) *httptest.ResponseRecorder {
		payload, _ := json.Marshal(map[string]any{"componentId": id, "version": "v1", "expected": expected, "document": document})
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("PATCH", "/", bytes.NewReader(payload)))
		return w
	}
	if w := request("Example", nil); w.Code != 200 {
		t.Fatalf("save: %d %s", w.Code, w.Body.String())
	}
	if w := request("Example", nil); w.Code != 409 {
		t.Fatalf("stale revision: %d", w.Code)
	}
	if w := request("../Example", nil); w.Code != 400 {
		t.Fatalf("traversal: %d", w.Code)
	}
	get := httptest.NewRecorder()
	h.ServeHTTP(get, httptest.NewRequest("GET", "/?componentId=Example&version=v1", nil))
	if get.Code != 200 || !bytes.Contains(get.Body.Bytes(), []byte("a.webp")) {
		t.Fatalf("read: %d %s", get.Code, get.Body.String())
	}
}
