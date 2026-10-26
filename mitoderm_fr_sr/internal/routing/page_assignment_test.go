package routing

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestActivatePageVersionIsScopedAndRejectsStaleOwner(t *testing.T) {
	h, file := setup(t)
	put := func(name, data string) {
		t.Helper()
		full := filepath.Join(h.root, name)
		_ = os.MkdirAll(filepath.Dir(full), 0755)
		if err := os.WriteFile(full, []byte(data), 0644); err != nil {
			t.Fatal(err)
		}
	}
	put("src/app/pages/Home/identity.json", `{"schemaVersion":1,"id":"Home","kind":"page","recommendedVersion":"v1","nextVersionNumber":3,"versions":["v1","v2"]}`)
	put("src/app/pages/Home/v2/version.json", `{"schemaVersion":1,"version":"v2","entry":"Page.tsx"}`)
	put("src/app/pages/Home/v2/Page.tsx", "export {}")
	if err := ActivatePageVersion(h.root, "home", "Home", "v1", "v2"); err != nil {
		t.Fatal(err)
	}
	data, _ := os.ReadFile(file)
	if strings.Count(string(data), `"version": "v2"`) != 1 || !strings.Contains(string(data), `"extra": "keep"`) {
		t.Fatal(string(data))
	}
	if err := ActivatePageVersion(h.root, "home", "Home", "v1", "v2"); err == nil {
		t.Fatal("stale assignment overwritten")
	}
}
