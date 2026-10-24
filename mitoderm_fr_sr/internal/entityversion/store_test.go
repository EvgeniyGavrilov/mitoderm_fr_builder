package entityversion

import (
	"encoding/json"
	"mitoderm.local/service/internal/projectconfig"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

func fixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	data, err := os.ReadFile("../../../mitoderm_fr/src/app/config/project.json")
	if err != nil {
		t.Fatal(err)
	}
	var config projectconfig.Config
	_ = json.Unmarshal(data, &config)
	config.Paths.PagesRoot = "workspace/screens"
	config.Paths.ComponentsRoot = "workspace/blocks"
	config.Paths.LegacyVersions = "settings/derived.json"
	data, _ = json.Marshal(config)
	put(t, root, projectconfig.ConfigPath, string(data))
	put(t, root, "settings/derived.json", `{"Home":"v1"}`)
	put(t, root, "workspace/screens/Home/identity.json", `{"schemaVersion":1,"id":"Home","productId":"keep","kind":"page","recommendedVersion":"v1","nextVersionNumber":2,"versions":["v1"]}`)
	put(t, root, "workspace/screens/Home/v1/version.json", `{"schemaVersion":1,"version":"v1","entry":"Page.tsx","composition":"components-list.json"}`)
	put(t, root, "workspace/screens/Home/v1/Page.tsx", "export {}")
	return root
}
func put(t *testing.T, root, name, text string) {
	t.Helper()
	full := filepath.Join(root, name)
	if err := os.MkdirAll(filepath.Dir(full), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(full, []byte(text), 0644); err != nil {
		t.Fatal(err)
	}
}

func TestReserveIsConcurrentAndNeverReusesNumbers(t *testing.T) {
	root := fixture(t)
	store := New(root)
	var wg sync.WaitGroup
	results := make(chan string, 8)
	for range 8 {
		wg.Go(func() {
			v, err := store.Reserve(projectconfig.PageKind, "Home")
			if err != nil {
				t.Error(err)
				return
			}
			results <- v
		})
	}
	wg.Wait()
	close(results)
	seen := map[string]bool{}
	for v := range results {
		if seen[v] {
			t.Fatal("reused", v)
		}
		seen[v] = true
	}
	if len(seen) != 8 {
		t.Fatal(seen)
	}
	passport, err := store.Read(projectconfig.PageKind, "Home")
	if err != nil || passport.NextVersionNumber != 10 || len(passport.Versions) != 1 {
		t.Fatal(passport, err)
	}
	data, _ := os.ReadFile(filepath.Join(root, "workspace/screens/Home/identity.json"))
	var raw map[string]any
	_ = json.Unmarshal(data, &raw)
	if raw["productId"] != "keep" {
		t.Fatal("identity data lost")
	}
}
func TestPublishAndRecommendationAreSeparateAndCacheIsDerived(t *testing.T) {
	root := fixture(t)
	store := New(root)
	put(t, root, "workspace/screens/Home/v2/version.json", `{"schemaVersion":1,"version":"v2","entry":"Page.tsx"}`)
	put(t, root, "workspace/screens/Home/v2/Page.tsx", "export {}")
	if err := store.Publish(projectconfig.PageKind, "Home", "v2"); err != nil {
		t.Fatal(err)
	}
	p, _ := store.Read(projectconfig.PageKind, "Home")
	if p.RecommendedVersion != "v1" || len(p.Versions) != 2 {
		t.Fatal(p)
	}
	if err := store.SetRecommended(projectconfig.PageKind, "Home", "v2"); err != nil {
		t.Fatal(err)
	}
	put(t, root, "settings/derived.json", `{"Home":"v99"}`)
	got, err := store.Recommendations()
	if err != nil || got["Home"] != "v2" {
		t.Fatal(got, err)
	}
	if err := store.SetRecommended(projectconfig.PageKind, "Home", "v99"); err == nil {
		t.Fatal("unpublished version accepted")
	}
	if _, err := store.Read(projectconfig.PageKind, "../Home"); err == nil {
		t.Fatal("traversal accepted")
	}
}

func TestMigrationPreservesDataAndDoesNotPublishDraftFolders(t *testing.T) {
	root := fixture(t)
	put(t, root, "workspace/screens/Home/identity.json", `{"id":"Home","productId":"keep"}`)
	put(t, root, "workspace/screens/Home/index.ts", `import { Page as V1 } from "./v1/Page"; const versions = () => ({v1:{Component:V1}});`)
	put(t, root, "workspace/screens/Home/v7/Page.tsx", "export {}")
	if err := Migrate(root); err != nil {
		t.Fatal(err)
	}
	p, err := New(root).Read(projectconfig.PageKind, "Home")
	if err != nil || p.NextVersionNumber != 8 || len(p.Versions) != 1 {
		t.Fatal(p, err)
	}
	data, _ := os.ReadFile(filepath.Join(root, "workspace/screens/Home/v7/version.json"))
	var v projectconfig.Version
	_ = json.Unmarshal(data, &v)
	if v.Version != "v7" || v.Entry != "Page.tsx" {
		t.Fatal(string(data))
	}
	if err := Migrate(root); err != nil {
		t.Fatal("migration not idempotent", err)
	}
}

func TestHTTPPersistsPassportBeforeAcknowledgment(t *testing.T) {
	root := fixture(t)
	put(t, root, "workspace/screens/Home/v2/version.json", `{"schemaVersion":1,"version":"v2","entry":"Page.tsx"}`)
	put(t, root, "workspace/screens/Home/v2/Page.tsx", "export {}")
	store := New(root)
	if err := store.Publish(projectconfig.PageKind, "Home", "v2"); err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	store.RecommendHTTP(w, httptest.NewRequest("PATCH", "/", strings.NewReader(`{"component":"Home","version":"v2"}`)))
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	passport, err := store.Read(projectconfig.PageKind, "Home")
	if err != nil || passport.RecommendedVersion != "v2" {
		t.Fatal(passport, err)
	}
	w = httptest.NewRecorder()
	store.RecommendHTTP(w, httptest.NewRequest("PATCH", "/", strings.NewReader(`{"component":"Home","version":"v99"}`)))
	if w.Code != 400 {
		t.Fatal(w.Code, w.Body)
	}
}

func TestRecommendationRollsBackWhenProjectionCannotBeWritten(t *testing.T) {
	root := fixture(t)
	put(t, root, "workspace/screens/Home/v2/version.json", `{"schemaVersion":1,"version":"v2","entry":"Page.tsx"}`)
	put(t, root, "workspace/screens/Home/v2/Page.tsx", "export {}")
	store := New(root)
	if err := store.Publish(projectconfig.PageKind, "Home", "v2"); err != nil {
		t.Fatal(err)
	}
	projection := filepath.Join(root, "settings/derived.json")
	if err := os.Remove(projection); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(projection, 0755); err != nil {
		t.Fatal(err)
	}
	if err := store.SetRecommended(projectconfig.PageKind, "Home", "v2"); err == nil {
		t.Fatal("write failure ignored")
	}
	passport, err := store.Read(projectconfig.PageKind, "Home")
	if err != nil || passport.RecommendedVersion != "v1" {
		t.Fatal(passport, err)
	}
}
