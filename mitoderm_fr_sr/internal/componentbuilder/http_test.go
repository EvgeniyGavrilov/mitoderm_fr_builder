package componentbuilder

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestHTTPCreateAndRejectStale(t *testing.T) {
	root := t.TempDir()
	for _, path := range []string{listPath, versionsPath, "src/app/components/.keep", "templates/component/index.ts"} {
		if err := os.MkdirAll(filepath.Dir(filepath.Join(root, path)), 0755); err != nil {
			t.Fatal(err)
		}
	}
	list := []byte(`[{"key":"trust"},{"key":"cta"}]`)
	os.WriteFile(filepath.Join(root, listPath), list, 0644)
	os.WriteFile(filepath.Join(root, versionsPath), []byte("{}"), 0644)
	os.WriteFile(filepath.Join(root, "templates/component/index.ts"), []byte("export const placeholder = true;"), 0644)
	h := NewHandler(root)
	body, _ := json.Marshal(Request{PageID: "Home", PageVersion: "v1", Label: "New", ExpectedRevision: Revision(list), Placement: Placement{AfterKey: pointer("trust"), BeforeKey: pointer("cta")}})
	send := func() *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("POST", "/api/component-builder", strings.NewReader(string(body))))
		return w
	}
	w := send()
	if w.Code != 201 {
		t.Fatal(w.Code, w.Body.String())
	}
	var result map[string]string
	json.Unmarshal(w.Body.Bytes(), &result)
	id := result["componentId"]
	if _, err := os.Stat(filepath.Join(root, "src/app/components", id, "identity.json")); err != nil {
		t.Fatal(err)
	}
	updated, _ := os.ReadFile(filepath.Join(root, listPath))
	var blocks []map[string]any
	json.Unmarshal(updated, &blocks)
	if len(blocks) != 3 || blocks[1]["key"] != id {
		t.Fatal(string(updated))
	}
	if w := send(); w.Code != 409 {
		t.Fatal("stale request accepted", w.Code)
	}
	directories, _ := os.ReadDir(filepath.Join(root, "src/app/components"))
	if len(directories) != 1 {
		t.Fatal("duplicate directory created")
	}
}
