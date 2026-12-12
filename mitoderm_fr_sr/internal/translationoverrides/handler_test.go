package translationoverrides

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const testID = `["footer.title","Title","Название","כותרת"]`

func save(t *testing.T, handler http.Handler, id string, expected any, translation map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	payload, err := json.Marshal(map[string]any{"id": id, "expected": expected, "translation": translation})
	if err != nil {
		t.Fatal(err)
	}
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(http.MethodPatch, "/api/translations", bytes.NewReader(payload)))
	return response
}

func savedDocument(t *testing.T, root string) document {
	t.Helper()
	data, err := os.ReadFile(filepath.Join(root, targetPath))
	if err != nil {
		t.Fatal(err)
	}
	doc, err := parseDocument(data)
	if err != nil {
		t.Fatal(err)
	}
	return doc
}

func TestSaveCreatesUpdatesAndPreservesOtherEntries(t *testing.T) {
	root := t.TempDir()
	handler := NewHandler(root)
	original := map[string]string{"en": "Reviewed title", "ru": "Новый\nзаголовок", "he": "כותרת חדשה"}
	response := save(t, handler, testID, nil, original)
	if response.Code != http.StatusOK {
		t.Fatalf("create: %d %s", response.Code, response.Body.String())
	}
	if !strings.HasSuffix(response.Body.String(), "\n") {
		t.Fatal("response is not newline terminated")
	}
	data, err := os.ReadFile(filepath.Join(root, targetPath))
	if err != nil || !bytes.HasSuffix(data, []byte("\n")) {
		t.Fatalf("stored JSON: %v %q", err, data)
	}
	doc := savedDocument(t, root)
	if doc.Format != 1 || !reflectDeepEqual(doc.Entries[testID], original) {
		t.Fatalf("saved entry: %#v", doc.Entries[testID])
	}

	stale := save(t, handler, testID, nil, map[string]string{"en": "Stale", "ru": "Устарело", "he": "ישן"})
	if stale.Code != http.StatusConflict {
		t.Fatalf("stale save: %d", stale.Code)
	}
	if !reflectDeepEqual(savedDocument(t, root).Entries[testID], original) {
		t.Fatal("conflict changed the document")
	}

	otherID := `["footer.company","Company","Компания","החברה"]`
	other := map[string]string{"en": "Company", "ru": "О компании", "he": "על החברה"}
	if response := save(t, handler, otherID, nil, other); response.Code != http.StatusOK {
		t.Fatalf("other entry: %d %s", response.Code, response.Body.String())
	}
	updated := map[string]string{"en": "Updated", "ru": "Обновлено", "he": "מעודכן"}
	if response := save(t, handler, testID, original, updated); response.Code != http.StatusOK {
		t.Fatalf("update: %d %s", response.Code, response.Body.String())
	}
	doc = savedDocument(t, root)
	if !reflectDeepEqual(doc.Entries[testID], updated) || !reflectDeepEqual(doc.Entries[otherID], other) {
		t.Fatalf("entries were not merged: %#v", doc.Entries)
	}
}

func TestRejectsInvalidRequestsWithoutWriting(t *testing.T) {
	root := t.TempDir()
	handler := NewHandler(root)
	valid := map[string]string{"en": "Title", "ru": "Название", "he": "כותרת"}
	for name, body := range map[string]string{
		"malformed":        `{`,
		"unknown field":    `{"id":"","expected":null,"translation":{},"extra":true}`,
		"missing expected": `{"id":"` + testID + `","translation":{"en":"Title","ru":"Название","he":"כותרת"}}`,
		"invalid id":       `{"id":"bad","expected":null,"translation":{"en":"Title","ru":"Название","he":"כותרת"}}`,
		"empty":            `{"id":"` + testID + `","expected":null,"translation":{"en":" ","ru":"Название","he":"כותרת"}}`,
		"missing language": `{"id":"` + testID + `","expected":null,"translation":{"en":"Title","ru":"Название"}}`,
		"unknown language": `{"id":"` + testID + `","expected":null,"translation":{"en":"Title","ru":"Название","he":"כותרת","fr":"Titre"}}`,
	} {
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, httptest.NewRequest(http.MethodPatch, "/api/translations", strings.NewReader(body)))
		if response.Code < 400 || response.Code >= 500 {
			t.Fatalf("%s: %d %s", name, response.Code, response.Body.String())
		}
	}
	if _, err := os.Stat(filepath.Join(root, targetPath)); !os.IsNotExist(err) {
		t.Fatal("invalid request created the file")
	}
	response := save(t, handler, testID, nil, map[string]string{"en": strings.Repeat("a", maxText+1), "ru": valid["ru"], "he": valid["he"]})
	if response.Code != http.StatusUnprocessableEntity {
		t.Fatalf("long translation: %d", response.Code)
	}
	response = httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/api/translations", nil))
	if response.Code != http.StatusMethodNotAllowed || response.Header().Get("Allow") != http.MethodPatch {
		t.Fatalf("method: %d %s", response.Code, response.Header().Get("Allow"))
	}
}

func TestInvalidStoredDocumentIsNotReplaced(t *testing.T) {
	root := t.TempDir()
	if err := os.Mkdir(filepath.Join(root, "public"), 0755); err != nil {
		t.Fatal(err)
	}
	original := []byte(`{"format":2,"entries":{}}`)
	if err := os.WriteFile(filepath.Join(root, targetPath), original, 0644); err != nil {
		t.Fatal(err)
	}
	response := save(t, NewHandler(root), testID, nil, map[string]string{"en": "Title", "ru": "Название", "he": "כותרת"})
	if response.Code != http.StatusInternalServerError {
		t.Fatalf("stored document: %d", response.Code)
	}
	data, err := os.ReadFile(filepath.Join(root, targetPath))
	if err != nil || !bytes.Equal(data, original) {
		t.Fatal("invalid stored document was changed")
	}
}

func reflectDeepEqual(a, b any) bool {
	left, leftErr := json.Marshal(a)
	right, rightErr := json.Marshal(b)
	return leftErr == nil && rightErr == nil && bytes.Equal(left, right)
}
