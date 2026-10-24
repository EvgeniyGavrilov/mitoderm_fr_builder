package routing

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const fixture = `[{"id":"site","label":"Root","path":"/","layoutId":"Root","children":[{"id":"home","label":"Home","index":true,"pageId":"Home"},{"id":"journal","label":"Journal","path":"journal","pageId":"Journal","children":[{"id":"article","label":"ArticleDetail","path":":id","pageId":"ArticleDetail"}]},{"id":"events","label":"Events","path":"events","pageId":"Events","extra":"keep"}]}]`

func setup(t *testing.T) (*Handler, string) {
	t.Helper()
	root := t.TempDir()
	writeRoutingConfig(t, root, legacyRoutesPath)
	path := filepath.Join(root, legacyRoutesPath)
	if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(fixture), 0644); err != nil {
		t.Fatal(err)
	}
	return NewHandler(root), path
}
func send(h *Handler, method, body string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest(method, "/api/routes", strings.NewReader(body)))
	return w
}
func TestUpdate(t *testing.T) {
	h, path := setup(t)
	get := send(h, "GET", "")
	if get.Code != 200 {
		t.Fatal(get.Code, get.Body.String())
	}
	var state struct{ Revision string }
	json.Unmarshal(get.Body.Bytes(), &state)
	body := `{"routeId":"journal","label":"Articles","path":"articles","expectedRevision":"` + state.Revision + `"}`
	result := send(h, "PATCH", body)
	if result.Code != 200 {
		t.Fatal(result.Code, result.Body.String())
	}
	data, _ := os.ReadFile(path)
	for _, want := range []string{`"label": "Articles"`, `"path": "articles"`, `"extra": "keep"`, `"path": ":id"`} {
		if !strings.Contains(string(data), want) {
			t.Fatal(want, string(data))
		}
	}
	if send(h, "PATCH", body).Code != 409 {
		t.Fatal("stale request accepted")
	}
}
func TestRejectWithoutMutation(t *testing.T) {
	for _, change := range []struct{ id, label, path string }{
		{"events", "Events", "journal"}, {"events", "", "events"}, {"events", "Events", "/outside"},
		{"events", "Events", "../outside"}, {"article", "ArticleDetail", ":slug"}, {"site", "Root", "other"},
		{"missing", "Missing", "missing"},
	} {
		t.Run(change.id+change.path, func(t *testing.T) {
			h, path := setup(t)
			get := send(h, "GET", "")
			var state struct{ Revision string }
			json.Unmarshal(get.Body.Bytes(), &state)
			body, _ := json.Marshal(map[string]string{"routeId": change.id, "label": change.label, "path": change.path, "expectedRevision": state.Revision})
			if w := send(h, "PATCH", string(body)); w.Code < 400 {
				t.Fatal("invalid request accepted", w.Body.String())
			}
			data, _ := os.ReadFile(path)
			if string(data) != fixture {
				t.Fatal("partial mutation")
			}
		})
	}
}
func TestIndexConversion(t *testing.T) {
	h, _ := setup(t)
	get := send(h, "GET", "")
	var state struct{ Revision string }
	json.Unmarshal(get.Body.Bytes(), &state)
	body, _ := json.Marshal(map[string]string{"routeId": "home", "label": "Home", "path": "start", "expectedRevision": state.Revision})
	w := send(h, "PATCH", string(body))
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	if strings.Contains(w.Body.String(), `"index":true`) {
		t.Fatal("index not converted")
	}
}

func TestWriteFailureKeepsOriginal(t *testing.T) {
	h, path := setup(t)
	get := send(h, "GET", "")
	var state struct{ Revision string }
	json.Unmarshal(get.Body.Bytes(), &state)
	if err := os.WriteFile(filepath.Join(filepath.Dir(path), ".routes-tmp"), []byte("occupied"), 0644); err != nil {
		t.Fatal(err)
	}
	body, _ := json.Marshal(map[string]string{"routeId": "events", "label": "Schedule", "path": "schedule", "expectedRevision": state.Revision})
	if w := send(h, "PATCH", string(body)); w.Code < 400 {
		t.Fatal("write failure ignored")
	}
	data, _ := os.ReadFile(path)
	if string(data) != fixture {
		t.Fatal("original overwritten")
	}
}
