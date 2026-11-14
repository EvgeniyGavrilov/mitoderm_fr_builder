package routing

import (
	"encoding/json"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func creationFixture(t *testing.T) (*Handler, string) {
	t.Helper()
	h, routes := setup(t)
	source := "../../../mitoderm_fr/templates/page"
	err := filepath.WalkDir(source, func(name string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		relative, _ := filepath.Rel(source, name)
		target := filepath.Join(h.root, "templates/page", relative)
		if entry.IsDir() {
			return os.MkdirAll(target, 0755)
		}
		data, err := os.ReadFile(name)
		if err != nil {
			return err
		}
		return os.WriteFile(target, data, 0644)
	})
	if err != nil {
		t.Fatal(err)
	}
	if err = os.MkdirAll(filepath.Join(h.root, "src/app/pages"), 0755); err != nil {
		t.Fatal(err)
	}
	return h, routes
}
func createBody(t *testing.T, h *Handler, parent, path, name string) string {
	t.Helper()
	var current snapshot
	json.Unmarshal(send(h, "GET", "").Body.Bytes(), &current)
	body, _ := json.Marshal(map[string]string{"parentId": parent, "path": path, "pageName": name, "preset": "page", "expectedRevision": current.Revision})
	return string(body)
}
func TestCreateNestedPageFromConfiguredPreset(t *testing.T) {
	h, routes := creationFixture(t)
	request := createBody(t, h, "journal", "test-product", "ProductTest")
	response := send(h, "POST", request)
	if response.Code != 201 {
		t.Fatal(response.Code, response.Body.String())
	}
	var result struct {
		snapshot
		RouteID string `json:"routeId"`
		PageID  string `json:"pageId"`
	}
	json.Unmarshal(response.Body.Bytes(), &result)
	if result.PageID != "ProductTest" || !strings.HasPrefix(result.RouteID, "route-") {
		t.Fatal(response.Body.String())
	}
	data, _ := os.ReadFile(routes)
	if !strings.Contains(string(data), `"extra": "keep"`) || !strings.Contains(string(data), `"pageId": "ProductTest"`) {
		t.Fatal(string(data))
	}
	for _, name := range []string{"index.ts", "v1/Page.tsx", "v1/components-list.json", "v1/Page.test.tsx"} {
		actual, err := os.ReadFile(filepath.Join(h.root, "src/app/pages/ProductTest", name))
		expected, _ := os.ReadFile(filepath.Join(h.root, "templates/page", name))
		if err != nil || string(actual) != string(expected) {
			t.Fatal("template not copied exactly", name, err)
		}
	}
	context, _ := os.ReadFile(filepath.Join(h.root, "src/app/pages/ProductTest/v1/agent-context.json"))
	if !strings.Contains(string(context), `"entityId": "ProductTest"`) {
		t.Fatal(string(context))
	}
	if send(h, "POST", request).Code != 409 {
		t.Fatal("stale create accepted")
	}
}
func TestCreateRejectsInvalidPlacementWithoutFiles(t *testing.T) {
	for _, c := range []struct{ parent, path, name string }{{"missing", "test", "Missing"}, {"home", "test", "IndexChild"}, {"site", "events", "Duplicate"}, {"site", "../bad", "Traversal"}, {"site", "/absolute", "Absolute"}, {"site", "", "DuplicateIndex"}, {"site", "test", "../Page"}} {
		t.Run(c.name, func(t *testing.T) {
			h, routes := creationFixture(t)
			response := send(h, "POST", createBody(t, h, c.parent, c.path, c.name))
			if response.Code < 400 {
				t.Fatal(response.Body.String())
			}
			actual, _ := os.ReadFile(routes)
			if string(actual) != fixture {
				t.Fatal("routes changed")
			}
			files, _ := os.ReadDir(filepath.Join(h.root, "src/app/pages"))
			if len(files) != 0 {
				t.Fatal("orphan page", files)
			}
		})
	}
}
func TestCreateRollbackAndTemplateProtection(t *testing.T) {
	h, routes := creationFixture(t)
	os.WriteFile(filepath.Join(filepath.Dir(routes), ".routes-tmp"), []byte("occupied"), 0644)
	response := send(h, "POST", createBody(t, h, "site", "test", "Rollback"))
	if response.Code < 400 {
		t.Fatal(response.Body.String())
	}
	entries, _ := os.ReadDir(filepath.Join(h.root, "src/app/pages"))
	if len(entries) != 0 {
		t.Fatal("page remains after failed route commit")
	}
	os.Remove(filepath.Join(filepath.Dir(routes), ".routes-tmp"))
	os.Symlink(filepath.Join(h.root, "src/app/routing/routes.json"), filepath.Join(h.root, "templates/page/unsafe.json"))
	if send(h, "POST", createBody(t, h, "site", "test", "Unsafe")).Code < 400 {
		t.Fatal("template symlink accepted")
	}
}
func TestCreateTopLevelAndNestedIndex(t *testing.T) {
	h, _ := creationFixture(t)
	for _, c := range []struct{ parent, path, name string }{{"", "testing", "TestRoot"}, {"events", "", "EventsIndex"}} {
		// An assigned parent already owns its URL, so its index must be rejected.
		response := send(h, "POST", createBody(t, h, c.parent, c.path, c.name))
		if c.parent == "" && response.Code != 201 {
			t.Fatal(response.Code, response.Body.String())
		}
		if c.parent != "" && response.Code != 409 {
			t.Fatal("duplicate parent/index URL accepted")
		}
	}
}

func TestCreateRejectsCaseInsensitivePageCollision(t *testing.T) {
	h, _ := creationFixture(t)
	if err := os.MkdirAll(filepath.Join(h.root, "src/app/components/ProductTest"), 0755); err != nil {
		t.Fatal(err)
	}
	response := send(h, "POST", createBody(t, h, "site", "test", "producttest"))
	if response.Code != 409 || !strings.Contains(response.Body.String(), "уже используется") {
		t.Fatal(response.Code, response.Body.String())
	}
	entries, _ := os.ReadDir(filepath.Join(h.root, "src/app/pages"))
	if len(entries) != 0 {
		t.Fatal("orphan page")
	}
}

func TestCreateRejectsAmbiguousDynamicURL(t *testing.T) {
	h, _ := creationFixture(t)
	response := send(h, "POST", createBody(t, h, "journal", ":slug", "OtherArticle"))
	if response.Code != 409 || !strings.Contains(response.Body.String(), "URL already exists") {
		t.Fatal(response.Code, response.Body.String())
	}
}
