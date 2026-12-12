package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func fixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	put(t, root, "src/app/config/project.json", `{"schemaVersion":1,"paths":{"pagesRoot":"pages","componentsRoot":"components","routes":"routes.json"},"entityFiles":{"identity":"identity.json","versionManifest":"version.json"}}`)
	put(t, root, "routes.json", `[{"children":[{"pageId":"Home"},{"pageId":"Home","version":"v2"},{"pageId":"Home"},{"pageId":"Legacy"}]}]`)
	put(t, root, "pages/Home/identity.json", `{"id":"Home","kind":"page","recommendedVersion":"v1","versions":["v1","v2"]}`)
	for _, v := range []string{"v1", "v2"} {
		put(t, root, "pages/Home/"+v+"/version.json", `{"version":"`+v+`","composition":"blocks.json"}`)
	}
	put(t, root, "pages/Home/v1/blocks.json", `[{"componentId":"CTA","version":"v1"},{"componentId":"CTA","version":"v1"},{"componentId":"NotNeeded","version":"v99","hidden":true}]`)
	put(t, root, "pages/Home/v2/blocks.json", `[{"componentId":"CTA"},{"componentId":"CTA","version":"v10"}]`)
	put(t, root, "pages/Legacy/identity.json", `{"id":"Legacy","kind":"page","recommendedVersion":"v1","versions":["v1"]}`)
	put(t, root, "pages/Legacy/v1/version.json", `{"version":"v1"}`)
	put(t, root, "components/CTA/identity.json", `{"id":"CTA","kind":"component","recommendedVersion":"v2","versions":["v1","v2","v10"]}`)
	put(t, root, "components/CTA/index.ts", "// original facade")
	put(t, root, "components/CTA/shared/logo.svg", "shared asset")
	for _, v := range []string{"v1", "v2", "v3", "v10"} {
		put(t, root, "components/CTA/"+v+"/Component.tsx", "// original implementation")
		put(t, root, "components/CTA/"+v+"/assets/image.webp", "image bytes")
	}
	return root
}
func put(t *testing.T, root, name, value string) {
	t.Helper()
	file := filepath.Join(root, name)
	if err := os.MkdirAll(filepath.Dir(file), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, []byte(value), 0644); err != nil {
		t.Fatal(err)
	}
}
func TestCollectRequirements(t *testing.T) {
	root := fixture(t)
	result, _, skipped, err := collect(root)
	if err != nil {
		t.Fatal(err)
	}
	expected := map[string]componentRequirement{"CTA": {
		Versions:  []string{"v1", "v2", "v10"},
		SourceDir: "components/CTA", TargetDir: "build/components-test/components/CTA",
		CopyPaths: []string{"identity.json", "index.ts", "shared", "v1", "v10", "v2"},
	}}
	if !reflect.DeepEqual(result, expected) {
		t.Fatalf("requirements: %#v", result)
	}
	if !reflect.DeepEqual(skipped, []string{"Legacy/v1"}) {
		t.Fatalf("missing-composition pages: %v", skipped)
	}
	first, _ := json.Marshal(result)
	again, _, _, err := collect(root)
	if err != nil {
		t.Fatal(err)
	}
	second, _ := json.Marshal(again)
	if string(first) != string(second) {
		t.Fatal("non-deterministic result")
	}
}

func TestCopyPathsPreserveSharedFilesAndWholeSelectedVersion(t *testing.T) {
	root := fixture(t)
	put(t, root, "routes.json", `[{"pageId":"Home"}]`)
	result, _, _, err := collect(root)
	if err != nil {
		t.Fatal(err)
	}
	entry := result["CTA"]
	if entry.SourceDir == entry.TargetDir {
		t.Fatal("test destination overlaps source")
	}
	if _, err := os.Stat(filepath.Join(root, entry.TargetDir)); !os.IsNotExist(err) {
		t.Fatal("collect must not create the destination")
	}
	if !reflect.DeepEqual(entry.CopyPaths, []string{"identity.json", "index.ts", "shared", "v1"}) {
		t.Fatalf("unexpected copy paths: %v", entry.CopyPaths)
	}
	// A directory entry includes all nested assets; no source files are rewritten.
	for _, relative := range []string{"index.ts", "shared/logo.svg", "v1/Component.tsx", "v1/assets/image.webp"} {
		if _, err := os.ReadFile(filepath.Join(root, entry.SourceDir, relative)); err != nil {
			t.Fatal(err)
		}
	}
	data, _ := os.ReadFile(filepath.Join(root, entry.SourceDir, "index.ts"))
	if string(data) != "// original facade" {
		t.Fatal("rewrote source facade")
	}
}

func TestPrepareScriptIsAdvertisedOnlyWhenPresent(t *testing.T) {
	root := fixture(t)
	put(t, root, "components/CTA/prepare.go", "package main")
	result, _, _, err := collect(root)
	if err != nil {
		t.Fatal(err)
	}
	if result["CTA"].PrepareScript != "components/CTA/prepare.go" {
		t.Fatal("missing component preparer path")
	}
}

func TestMissingSelectedDirectoryPreservesPreviousJSON(t *testing.T) {
	root := fixture(t)
	put(t, root, "pages/components-required.json", `{"Previous":["v1"]}`)
	if err := os.RemoveAll(filepath.Join(root, "components/CTA/v2")); err != nil {
		t.Fatal(err)
	}
	if err := run(root); err == nil || !strings.Contains(err.Error(), "components/CTA/v2") {
		t.Fatalf("expected missing directory error, got %v", err)
	}
	data, err := os.ReadFile(filepath.Join(root, "pages/components-required.json"))
	if err != nil || string(data) != `{"Previous":["v1"]}` {
		t.Fatal("changed previous output", err)
	}
}
func TestBrokenRequirementsFailWithSourcePath(t *testing.T) {
	for _, bad := range []string{`[{"componentId":"CTA","version":"v99"}]`, `[{"componentId":"Missing"}]`, `[{"componentId":"../CTA"}]`, `not JSON`} {
		t.Run(bad, func(t *testing.T) {
			root := fixture(t)
			put(t, root, "pages/Home/v1/blocks.json", bad)
			if _, _, _, err := collect(root); err == nil || !strings.Contains(err.Error(), "pages/Home/v1/blocks.json") {
				t.Fatalf("expected source error, got %v", err)
			}
		})
	}
	root := fixture(t)
	put(t, root, "routes.json", `[{"pageId":"Home","version":"v99"}]`)
	if _, _, _, err := collect(root); err == nil {
		t.Fatal("accepted missing page version")
	}
}

func TestFailedRunPreservesPreviousJSON(t *testing.T) {
	root := fixture(t)
	put(t, root, "pages/components-required.json", `{"Previous":["v1"]}`)
	put(t, root, "pages/Home/v1/blocks.json", `[{"componentId":"CTA","version":"v99"}]`)
	if err := run(root); err == nil {
		t.Fatal("accepted missing version")
	}
	data, err := os.ReadFile(filepath.Join(root, "pages/components-required.json"))
	if err != nil || string(data) != `{"Previous":["v1"]}` {
		t.Fatal("failed run changed previous output", err)
	}
}
