package componentareas

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"sync"
	"testing"
)

const validLayer = `{"schemaVersion":1,"enabled":true,"areas":[{"id":"buy","name":"Купить","href":"/product/a","label":{"en":"Buy","ru":"Купить","he":"קנייה"},"desktop":[50,50,20,30],"mobile":[50,60,40,20]}]}`

func TestLayerSaveFromImportedJSONWithoutRead(t *testing.T) {
	_, h, name := layerFixture(t)
	payload := func(expected, document string) string {
		data, err := json.Marshal(map[string]any{"componentId": "Example", "version": "v1", "expected": json.RawMessage(expected), "document": json.RawMessage(document)})
		if err != nil {
			t.Fatal(err)
		}
		return string(data)
	}
	empty := `{"schemaVersion":1,"enabled":false,"areas":[]}`
	response := callLayer(h, "PATCH", "/", payload(empty, validLayer))
	if response.Code != 200 {
		t.Fatalf("create without GET: %d %s", response.Code, response.Body.String())
	}
	stored, err := os.ReadFile(name)
	if err != nil || !equivalent(stored, []byte(validLayer)) {
		t.Fatalf("saved document: %s, %v", stored, err)
	}
	// A stale imported file cannot overwrite newer data.
	expectLayerError(t, callLayer(h, "PATCH", "/", payload(empty, empty)), 409, "revision_conflict")
	// Formatting and object key order do not affect the snapshot comparison.
	var value any
	_ = json.Unmarshal([]byte(validLayer), &value)
	reformatted, _ := json.MarshalIndent(value, "", "    ")
	response = callLayer(h, "PATCH", "/", payload(string(reformatted), empty))
	if response.Code != 200 {
		t.Fatalf("update from JSON: %d %s", response.Code, response.Body.String())
	}
	expectLayerError(t, callLayer(h, "PATCH", "/", payload(`null`, empty)), 400, "invalid_expected")
}

func layerFixture(t *testing.T) (string, *Handler, string) {
	t.Helper()
	root := t.TempDir()
	config, err := os.ReadFile("../../../mitoderm_fr/src/app/config/project.json")
	if err != nil {
		t.Fatal(err)
	}
	files := map[string][]byte{"src/app/config/project.json": config}
	for _, id := range []string{"Example", "Other"} {
		files["src/app/components/"+id+"/identity.json"] = []byte(`{"id":"` + id + `","kind":"component"}`)
		for _, version := range []string{"v1", "v2"} {
			files["src/app/components/"+id+"/"+version+"/version.json"] = []byte(`{"schemaVersion":1,"version":"` + version + `","entry":"Component.tsx"}`)
		}
	}
	for name, data := range files {
		p := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(p), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, data, 0644); err != nil {
			t.Fatal(err)
		}
	}
	return root, NewHandler(root), filepath.Join(root, "src/app/components/Example/v1/link-areas.json")
}

func callLayer(h *Handler, method, target, body string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	h.Layer(w, httptest.NewRequest(method, target, strings.NewReader(body)))
	return w
}

func getLayer(t *testing.T, h *Handler, id, version string) LayerResponse {
	t.Helper()
	w := callLayer(h, "GET", "/?componentId="+id+"&version="+version, "")
	var result LayerResponse
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &result) != nil {
		t.Fatalf("GET: %d %s", w.Code, w.Body.String())
	}
	return result
}

func layerPayload(t *testing.T, owner LayerResponse, document string) string {
	t.Helper()
	data, err := json.Marshal(layerRequest{ComponentID: owner.ComponentID, Version: owner.Version, ExpectedRevision: owner.Revision, Document: json.RawMessage(document)})
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}

func expectLayerError(t *testing.T, w *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	var body struct {
		Error layerError `json:"error"`
	}
	if w.Code != status || json.Unmarshal(w.Body.Bytes(), &body) != nil || body.Error.Code != code {
		t.Fatalf("want %d/%s, got %d %s", status, code, w.Code, w.Body.String())
	}
}

func TestLayerDefaultsPersistenceDisableAndOwnerScope(t *testing.T) {
	root, h, name := layerFixture(t)
	initial := getLayer(t, h, "Example", "v1")
	if initial.Exists || initial.Document.Enabled || initial.Document.Areas == nil || len(initial.Document.Areas) != 0 || len(initial.Revision) != 64 {
		t.Fatalf("default: %+v", initial)
	}
	if _, err := os.Stat(name); !os.IsNotExist(err) {
		t.Fatal("GET wrote default document")
	}
	for _, owner := range []LayerResponse{getLayer(t, h, "Example", "v2"), getLayer(t, h, "Other", "v1")} {
		if owner.Revision == initial.Revision {
			t.Fatal("revision not scoped to owner/version")
		}
		owner.Revision = initial.Revision
		expectLayerError(t, callLayer(h, "PATCH", "/", layerPayload(t, owner, validLayer)), 409, "revision_conflict")
	}
	w := callLayer(h, "PATCH", "/", layerPayload(t, initial, validLayer))
	if w.Code != 200 {
		t.Fatalf("save: %d %s", w.Code, w.Body.String())
	}
	saved := getLayer(t, NewHandler(root), "Example", "v1")
	if !saved.Exists || !saved.Document.Enabled || len(saved.Document.Areas) != 1 || saved.Revision == initial.Revision {
		t.Fatalf("saved: %+v", saved)
	}
	stored, _ := os.ReadFile(name)
	if bytes.Contains(stored, []byte(`"images"`)) {
		t.Fatal("images became required storage")
	}
	disabled := strings.Replace(validLayer, `"enabled":true`, `"enabled":false`, 1)
	if w := callLayer(h, "PATCH", "/", layerPayload(t, saved, disabled)); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	state := getLayer(t, h, "Example", "v1")
	if state.Document.Enabled || !reflect.DeepEqual(state.Document.Areas, saved.Document.Areas) {
		t.Fatal("disable lost areas")
	}
	if w := callLayer(h, "PATCH", "/", layerPayload(t, state, validLayer)); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	if !getLayer(t, h, "Example", "v1").Document.Enabled {
		t.Fatal("reenable failed")
	}
	for _, p := range []string{"src/app/components/Other/v1/link-areas.json", "src/app/components/Example/v2/link-areas.json"} {
		if _, err := os.Stat(filepath.Join(root, p)); !os.IsNotExist(err) {
			t.Fatal("wrote another owner/version")
		}
	}
	children, _ := os.ReadDir(filepath.Dir(name))
	for _, child := range children {
		if strings.HasPrefix(child.Name(), ".areas-") {
			t.Fatal("temporary file leaked")
		}
	}
}

func TestLayerValidation(t *testing.T) {
	for _, href := range []string{"/product/a?lang=he#buy", "https://example.org/p", "http://example.org", "#details"} {
		if _, err := parseLayer([]byte(strings.Replace(validLayer, "/product/a", href, 1))); err != nil {
			t.Fatalf("%s: %v", href, err)
		}
	}
	cases := map[string]string{
		"empty": "{}", "null": "null", "images": strings.Replace(validLayer, `"enabled":true`, `"enabled":true,"images":{}`, 1),
		"no enabled": strings.Replace(validLayer, `"enabled":true,`, "", 1), "null enabled": strings.Replace(validLayer, `"enabled":true`, `"enabled":null`, 1),
		"bad enabled": strings.Replace(validLayer, `"enabled":true`, `"enabled":"true"`, 1), "schema": strings.Replace(validLayer, `"schemaVersion":1`, `"schemaVersion":2`, 1),
		"no name": strings.Replace(validLayer, `"name":"Купить",`, "", 1), "null label": strings.Replace(validLayer, `"ru":"Купить"`, `"ru":null`, 1),
		"missing label": strings.Replace(validLayer, `"ru":"Купить",`, "", 1), "null bounds": strings.Replace(validLayer, `[50,50,20,30]`, `[null,50,20,30]`, 1),
		"few bounds": strings.Replace(validLayer, `[50,50,20,30]`, `[50,50,20]`, 1), "extra bounds": strings.Replace(validLayer, `[50,50,20,30]`, `[50,50,20,30,40]`, 1),
		"negative": strings.Replace(validLayer, `[50,50,20,30]`, `[-1,50,20,30]`, 1), "zero size": strings.Replace(validLayer, `[50,50,20,30]`, `[50,50,0,30]`, 1),
		"oversize": strings.Replace(validLayer, `[50,50,20,30]`, `[50,50,101,30]`, 1), "overflow": strings.Replace(validLayer, `[50,50,20,30]`, `[1e999,50,20,30]`, 1),
		"too long name": strings.Replace(validLayer, `"name":"Купить"`, `"name":"`+strings.Repeat("x", 513)+`"`, 1),
	}
	for _, href := range []string{"javascript:alert(1)", "data:text/html,test", "//evil.example", "/\\evil.example", "/%2fevil.example", "/path%0Aheader", "https://user:pass@example.org", "relative/path", "", "#"} {
		encoded, _ := json.Marshal(href)
		cases["href "+href] = strings.Replace(validLayer, `"/product/a"`, string(encoded), 1)
	}
	var generic map[string]any
	_ = json.Unmarshal([]byte(validLayer), &generic)
	area := generic["areas"].([]any)[0]
	generic["areas"] = []any{area, area}
	duplicate, _ := json.Marshal(generic)
	cases["duplicate"] = string(duplicate)
	rows := []any{}
	for i := 0; i < 201; i++ {
		rows = append(rows, area)
	}
	generic["areas"] = rows
	many, _ := json.Marshal(generic)
	cases["count"] = string(many)
	_, h, name := layerFixture(t)
	initial := getLayer(t, h, "Example", "v1")
	for label, data := range cases {
		t.Run(label, func(t *testing.T) {
			expectLayerError(t, callLayer(h, "PATCH", "/", layerPayload(t, initial, data)), 422, "invalid_document")
		})
	}
	if _, err := os.Stat(name); !os.IsNotExist(err) {
		t.Fatal("validation wrote data")
	}
	expectLayerError(t, callLayer(h, "PATCH", "/", `{`), 400, "invalid_request")
	expectLayerError(t, callLayer(h, "PATCH", "/", layerPayload(t, initial, validLayer)+`{}`), 400, "invalid_request")
	expectLayerError(t, callLayer(h, "PATCH", "/", `{"componentId":"Example","version":"v1","document":`+validLayer+`}`), 400, "invalid_revision")
	expectLayerError(t, callLayer(h, "PATCH", "/", `{"document":"`+strings.Repeat("x", maxDocument+8192)+`"}`), 413, "document_too_large")
	expectLayerError(t, callLayer(h, "PATCH", "/", layerPayload(t, initial, `{"padding":"`+strings.Repeat("x", maxDocument)+`"}`)), 413, "document_too_large")
	expectLayerError(t, callLayer(h, "DELETE", "/", ""), 405, "method_not_allowed")
}

func TestLayerConcurrentSavesAcrossHandlerInstances(t *testing.T) {
	root, h, _ := layerFixture(t)
	initial := getLayer(t, h, "Example", "v1")
	var wg sync.WaitGroup
	results := make(chan int, 16)
	for i := 0; i < 16; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			results <- callLayer(NewHandler(root), "PATCH", "/", layerPayload(t, initial, validLayer)).Code
		}()
	}
	wg.Wait()
	close(results)
	counts := map[int]int{}
	for status := range results {
		counts[status]++
	}
	if counts[200] != 1 || counts[409] != 15 {
		t.Fatal(counts)
	}
}

func TestLegacySpotlightAndLayerStorageAreIndependent(t *testing.T) {
	_, h, layerName := layerFixture(t)
	legacyName := filepath.Join(filepath.Dir(layerName), "areas.json")
	fixture, err := os.ReadFile("../../../mitoderm_fr/src/app/components/SpotlightImageMask/v5/areas.json")
	if err != nil {
		t.Fatal(err)
	}
	if !validDocument(fixture) {
		t.Fatal("invalid real legacy fixture")
	}
	if err := os.WriteFile(legacyName, fixture, 0644); err != nil {
		t.Fatal(err)
	}
	initial := getLayer(t, h, "Example", "v1")
	if initial.Exists || initial.Document.Enabled || len(initial.Document.Areas) != 0 {
		t.Fatal("legacy component settings were implicitly imported")
	}
	// An explicit conversion prepares only the link document; no file is migrated.
	converted, err := ConvertLegacyDocument(fixture)
	if err != nil || !converted.Enabled || len(converted.Areas) == 0 {
		t.Fatal(converted, err)
	}
	if converted.Areas[0].Name != converted.Areas[0].ID {
		t.Fatal("missing legacy name default")
	}
	payload, _ := json.Marshal(converted)
	if bytes.Contains(payload, []byte(`"images"`)) {
		t.Fatal("conversion contains component images")
	}
	if _, err := os.Stat(layerName); !os.IsNotExist(err) {
		t.Fatal("conversion wrote layer")
	}
	if w := callLayer(h, "PATCH", "/", layerPayload(t, initial, string(payload))); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	storedLayer, _ := os.ReadFile(layerName)
	if _, err := parseLayer(storedLayer); err != nil {
		t.Fatal("stored component fields in layer", err)
	}
	unchanged, _ := os.ReadFile(legacyName)
	if !bytes.Equal(fixture, unchanged) {
		t.Fatal("layer save changed legacy component settings")
	}

	legacyGet := func() json.RawMessage {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", "/?componentId=Example&version=v1", nil))
		var result struct {
			Document json.RawMessage `json:"document"`
		}
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &result) != nil {
			t.Fatal(w.Body.String())
		}
		return result.Document
	}
	legacyExpected := legacyGet()
	if !equivalent(legacyExpected, fixture) {
		t.Fatal("legacy read changed")
	}
	var oldDoc map[string]any
	_ = json.Unmarshal(fixture, &oldDoc)
	oldDoc["images"].(map[string]any)["desktop"] = "updated.webp"
	updatedLegacy, _ := json.Marshal(oldDoc)
	legacyPatch := func() *httptest.ResponseRecorder {
		data, _ := json.Marshal(map[string]any{"componentId": "Example", "version": "v1", "expected": legacyExpected, "document": json.RawMessage(updatedLegacy)})
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("PATCH", "/", bytes.NewReader(data)))
		return w
	}
	before := getLayer(t, h, "Example", "v1")
	if w := legacyPatch(); w.Code != 200 {
		t.Fatal("legacy editing broken", w.Code, w.Body.String())
	}
	if w := legacyPatch(); w.Code != 409 {
		t.Fatal("legacy conflict lost", w.Code)
	}
	if !equivalent(legacyGet(), updatedLegacy) {
		t.Fatal("legacy edit not saved")
	}
	after := getLayer(t, h, "Example", "v1")
	if after.Revision != before.Revision {
		t.Fatal("component image edit changed layer revision")
	}
	stillLayer, _ := os.ReadFile(layerName)
	if !bytes.Equal(storedLayer, stillLayer) {
		t.Fatal("legacy edit changed layer")
	}
	// Even a corrupt legacy component file cannot affect the independent link layer.
	if err := os.WriteFile(legacyName, []byte("broken"), 0644); err != nil {
		t.Fatal(err)
	}
	if got := getLayer(t, h, "Example", "v1"); got.Revision != before.Revision {
		t.Fatal("layer depends on legacy settings")
	}
}

func TestLayerRejectsStoredImageFieldsWithoutRewriting(t *testing.T) {
	_, h, name := layerFixture(t)
	bad := strings.Replace(validLayer, `"enabled":true`, `"enabled":true,"images":{"desktop":"a.webp"}`, 1)
	if err := os.WriteFile(name, []byte(bad), 0644); err != nil {
		t.Fatal(err)
	}
	expectLayerError(t, callLayer(h, "GET", "/?componentId=Example&version=v1", ""), 500, "invalid_stored_document")
	stored, _ := os.ReadFile(name)
	if string(stored) != bad {
		t.Fatal("invalid file automatically migrated")
	}
}

func TestLayerRejectsInvalidOwnerAndLeavesCorruptOrCancelledStorageUntouched(t *testing.T) {
	root, h, name := layerFixture(t)
	for _, id := range []string{"..", "Example/../Other"} {
		expectLayerError(t, callLayer(h, "GET", "/?componentId="+id+"&version=v1", ""), 400, "invalid_owner")
	}
	expectLayerError(t, callLayer(h, "GET", "/?componentId=Missing&version=v1", ""), 404, "owner_not_found")
	expectLayerError(t, callLayer(h, "GET", "/?componentId=Example&version=v9", ""), 404, "owner_not_found")
	initial := getLayer(t, h, "Example", "v1")
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	w := httptest.NewRecorder()
	h.Layer(w, httptest.NewRequest("PATCH", "/", strings.NewReader(layerPayload(t, initial, validLayer))).WithContext(ctx))
	expectLayerError(t, w, 408, "request_cancelled")
	if _, err := os.Stat(name); !os.IsNotExist(err) {
		t.Fatal("cancelled write persisted")
	}
	for _, bad := range []string{`{"schemaVersion":`, `{"schemaVersion":1,"enabled":true,"areas":null}`, strings.Replace(validLayer, `"ru":"Купить",`, "", 1), strings.Repeat("x", maxDocument+1)} {
		if err := os.WriteFile(name, []byte(bad), 0644); err != nil {
			t.Fatal(err)
		}
		expectLayerError(t, callLayer(h, "GET", "/?componentId=Example&version=v1", ""), 500, "invalid_stored_document")
		expectLayerError(t, callLayer(h, "PATCH", "/", layerPayload(t, initial, validLayer)), 500, "invalid_stored_document")
		stored, _ := os.ReadFile(name)
		if string(stored) != bad {
			t.Fatal("corrupt file overwritten")
		}
	}
	if err := os.WriteFile(filepath.Join(root, "src/app/components/Example/identity.json"), []byte(`{"id":"Other"}`), 0644); err != nil {
		t.Fatal(err)
	}
	expectLayerError(t, callLayer(h, "GET", "/?componentId=Example&version=v1", ""), 400, "invalid_owner")
}

func TestLegacyEnabledMustBeBooleanWhenPresent(t *testing.T) {
	for _, enabled := range []string{"null", `"false"`, "0"} {
		data := []byte(`{"schemaVersion":1,"images":{"desktop":"a","mobile":"b"},"enabled":` + enabled + `,"areas":[]}`)
		if validDocument(data) {
			t.Fatal("legacy route accepted invalid enabled", enabled)
		}
		if _, err := ConvertLegacyDocument(data); err == nil {
			t.Fatal("new route accepted invalid stored enabled", enabled)
		}
	}
}

func TestFailedAtomicCommitCleansTemporaryFile(t *testing.T) {
	dir := t.TempDir()
	// A directory at the destination forces Rename to fail after temp-file Sync.
	if err := os.Mkdir(filepath.Join(dir, "areas.json"), 0755); err != nil {
		t.Fatal(err)
	}
	marker := filepath.Join(dir, "areas.json", "keep")
	if err := os.WriteFile(marker, []byte("unchanged"), 0644); err != nil {
		t.Fatal(err)
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	if err := writeDocument(root, ".", "areas.json", []byte(validLayer)); err == nil {
		t.Fatal("commit unexpectedly succeeded")
	}
	data, err := os.ReadFile(marker)
	if err != nil || string(data) != "unchanged" {
		t.Fatal("failed commit altered destination", err)
	}
	files, err := os.ReadDir(dir)
	if err != nil || len(files) != 1 || files[0].Name() != "areas.json" {
		t.Fatal("temporary file leaked", files, err)
	}
}

func TestRevisionIgnoresFormattingButPreservesLargeNumbers(t *testing.T) {
	a := revision("Example", "v1", []byte(`{"n":9007199254740992,"areas":[]}`))
	b := revision("Example", "v1", []byte("{\n  \"areas\": [], \"n\": 9007199254740992\n}"))
	c := revision("Example", "v1", []byte(`{"n":9007199254740993,"areas":[]}`))
	if a != b || a == c {
		t.Fatal("revision loses precision or depends on formatting")
	}
}

func TestLayerRejectsSymlinkPaths(t *testing.T) {
	for _, leaf := range []string{"link-areas.json", "../identity.json", "version.json"} {
		t.Run(leaf, func(t *testing.T) {
			_, h, name := layerFixture(t)
			target := filepath.Join(filepath.Dir(name), leaf)
			if err := os.Remove(target); err != nil && !os.IsNotExist(err) {
				t.Fatal(err)
			}
			outside := filepath.Join(t.TempDir(), "outside.json")
			if err := os.WriteFile(outside, []byte(validLayer), 0644); err != nil {
				t.Fatal(err)
			}
			if err := os.Symlink(outside, target); err != nil {
				t.Fatal(err)
			}
			expectLayerError(t, callLayer(h, "GET", "/?componentId=Example&version=v1", ""), 400, "invalid_owner")
			bytesAfter, _ := os.ReadFile(outside)
			if string(bytesAfter) != validLayer {
				t.Fatal("symlink target changed")
			}
		})
	}
}

func TestLayerPolygonGeometry(t *testing.T) {
	polygon := strings.Replace(validLayer, `[50,50,20,30]`, `[[10,10],[70,10],[70,40],[40,80],[10,40]]`, 1)
	parsed, err := parseLayer([]byte(polygon))
	if err != nil || len(parsed.Areas[0].Desktop.Polygon) != 5 || parsed.Areas[0].Desktop.Bounds != nil || parsed.Areas[0].Mobile.Bounds == nil {
		t.Fatalf("polygon parse: %+v, %v", parsed, err)
	}
	encoded, err := json.Marshal(parsed)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := parseLayer(encoded); err != nil {
		t.Fatalf("polygon round trip: %s, %v", encoded, err)
	}
	_, h, _ := layerFixture(t)
	initial := getLayer(t, h, "Example", "v1")
	if response := callLayer(h, "PATCH", "/", layerPayload(t, initial, polygon)); response.Code != 200 {
		t.Fatalf("polygon save: %d %s", response.Code, response.Body.String())
	}
	if got := getLayer(t, h, "Example", "v1"); len(got.Document.Areas[0].Desktop.Polygon) != 5 {
		t.Fatalf("saved polygon: %+v", got.Document.Areas[0].Desktop)
	}
	invalid := []string{
		`[[0,0],[10,0]]`,
		`[[0,0],[10,0],[20,0]]`,
		`[[0,0],[101,0],[20,20]]`,
		`[[0,0],[null,0],[20,20]]`,
	}
	for _, geometry := range invalid {
		data := strings.Replace(validLayer, `[50,50,20,30]`, geometry, 1)
		if _, err := parseLayer([]byte(data)); err == nil {
			t.Fatalf("invalid polygon accepted: %s", geometry)
		}
	}
}
