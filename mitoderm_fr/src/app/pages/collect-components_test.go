package main

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func fixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	put(t, root, "src/app/config/project.json", `{"schemaVersion":1,"paths":{"pagesRoot":"pages","componentsRoot":"components","routes":"routes.json","clientRoot":"client"},"entityFiles":{"identity":"identity.json","versionManifest":"version.json"}}`)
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
		SourceDir: "components/CTA", TargetDir: "client/components/CTA",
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

func TestCollectUsesConfiguredClientRoot(t *testing.T) {
	root := fixture(t)
	put(t, root, "src/app/config/project.json", `{"schemaVersion":1,"paths":{"pagesRoot":"pages","componentsRoot":"components","routes":"routes.json","clientRoot":"deployment/client"},"entityFiles":{"identity":"identity.json","versionManifest":"version.json"}}`)
	result, _, _, err := collect(root)
	if err != nil {
		t.Fatal(err)
	}
	if target := result["CTA"].TargetDir; target != "deployment/client/components/CTA" {
		t.Fatalf("configured target: %s", target)
	}
}

func TestCollectIncludesDirectApplicationDependencies(t *testing.T) {
	root := fixture(t)
	put(t, root, "src/App.tsx", `import { Navbar } from "@components/Navbar"; import { SceneNavMenu } from "@components/SceneNavMenu";`)
	put(t, root, "src/SceneMetadata.ts", `import { useSceneMetadataState } from "@components/SceneNavMenu/v2/sceneMetadata";`)
	put(t, root, "src/Ignored.test.tsx", `import { Missing } from "@components/Missing";`)
	put(t, root, "components/Navbar/identity.json", `{"id":"Navbar","kind":"component","recommendedVersion":"v2","versions":["v1","v2"]}`)
	put(t, root, "components/Navbar/v2/Component.tsx", `import { Logo } from "@components/Logo";`)
	put(t, root, "components/Logo/identity.json", `{"id":"Logo","kind":"component","recommendedVersion":"v1","versions":["v1"]}`)
	put(t, root, "components/Logo/v1/Component.tsx", "export const Component = () => null;")
	put(t, root, "components/SceneNavMenu/identity.json", `{"id":"SceneNavMenu","kind":"component","recommendedVersion":"v1","versions":["v1","v2"]}`)
	put(t, root, "components/SceneNavMenu/v1/Component.tsx", `import metadata from "../v2/sceneMetadata";`)
	put(t, root, "components/SceneNavMenu/v2/sceneMetadata.ts", "export const metadata = {};")
	result, _, _, err := collect(root)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(result["Navbar"].Versions, []string{"v2"}) {
		t.Fatalf("direct application dependency: %#v", result["Navbar"].Versions)
	}
	if !reflect.DeepEqual(result["Logo"].Versions, []string{"v1"}) {
		t.Fatalf("nested component dependency: %#v", result["Logo"].Versions)
	}
	if !reflect.DeepEqual(result["SceneNavMenu"].Versions, []string{"v1", "v2"}) {
		t.Fatalf("versioned component dependency: %#v", result["SceneNavMenu"].Versions)
	}
	if _, exists := result["Missing"]; exists {
		t.Fatal("included an import from a test file")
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

func preparerFixture(t *testing.T) string {
	t.Helper()
	root := fixture(t)
	put(t, root, "components/CTA/prepare.go", "package main")
	put(t, root, "components/Alpha/identity.json", `{"id":"Alpha","kind":"component","recommendedVersion":"v1","versions":["v1"]}`)
	put(t, root, "components/Alpha/v1/Component.tsx", "export const Component = () => null;")
	put(t, root, "components/Alpha/prepare.go", "package main")
	put(t, root, "pages/Home/v1/blocks.json", `[{"componentId":"CTA","version":"v1"},{"componentId":"Alpha","version":"v1"}]`)
	return root
}

func savedRequirements(t *testing.T, root string) map[string]componentRequirement {
	t.Helper()
	data, err := os.ReadFile(filepath.Join(root, "pages/components-required.json"))
	if err != nil {
		t.Fatal(err)
	}
	var requirements map[string]componentRequirement
	if err := json.Unmarshal(data, &requirements); err != nil {
		t.Fatal(err)
	}
	return requirements
}

func TestRunWritesFreshRequirementsBeforeSortedPreparation(t *testing.T) {
	root := preparerFixture(t)
	calls := []string{}
	err := runWithExecutor(root, func(frontend, script string) error {
		if frontend != root {
			t.Fatalf("wrong frontend root: %s", frontend)
		}
		requirements := savedRequirements(t, root)
		if !reflect.DeepEqual(requirements["CTA"].Versions, []string{"v1", "v2", "v10"}) {
			t.Fatalf("preparer received stale requirements: %#v", requirements["CTA"].Versions)
		}
		calls = append(calls, script)
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	expected := []string{"components/Alpha/prepare.go", "components/CTA/prepare.go"}
	if !reflect.DeepEqual(calls, expected) {
		t.Fatalf("preparer order: %v", calls)
	}
}

func TestRunRequiresPreparerBeforeWritingJSON(t *testing.T) {
	root := fixture(t)
	called := false
	err := runWithExecutor(root, func(_, _ string) error {
		called = true
		return nil
	})
	if err == nil || !strings.Contains(err.Error(), "components/CTA/prepare.go") {
		t.Fatalf("expected missing preparer error, got %v", err)
	}
	if called {
		t.Fatal("ran a preparer without the complete script set")
	}
	if _, statErr := os.Stat(filepath.Join(root, "pages/components-required.json")); !os.IsNotExist(statErr) {
		t.Fatal("wrote requirements before validating preparers", statErr)
	}
}

func TestRunStopsAfterFailedPreparer(t *testing.T) {
	root := preparerFixture(t)
	calls := []string{}
	err := runWithExecutor(root, func(_, script string) error {
		calls = append(calls, script)
		return errors.New("copy failed")
	})
	if err == nil || !strings.Contains(err.Error(), "Alpha") || !strings.Contains(err.Error(), "copy failed") {
		t.Fatalf("expected component preparation error, got %v", err)
	}
	if !reflect.DeepEqual(calls, []string{"components/Alpha/prepare.go"}) {
		t.Fatalf("continued after failure: %v", calls)
	}
	if _, ok := savedRequirements(t, root)["CTA"]; !ok {
		t.Fatal("failed preparation left stale requirements")
	}
}

func TestApplicationPageVersionsHaveJSONComposition(t *testing.T) {
	frontend := filepath.Clean(filepath.Join("..", "..", ".."))
	manifests, err := filepath.Glob(filepath.Join(frontend, "src/app/pages/*", "v*", "version.json"))
	if err != nil || len(manifests) == 0 {
		t.Fatal("page version manifests unavailable", err)
	}
	for _, manifest := range manifests {
		data, err := os.ReadFile(manifest)
		if err != nil {
			t.Fatal(err)
		}
		var metadata struct{ Composition string }
		if err := json.Unmarshal(data, &metadata); err != nil {
			t.Fatal(err)
		}
		if metadata.Composition == "" {
			t.Errorf("%s: missing composition", manifest)
			continue
		}
		composition, err := os.ReadFile(filepath.Join(filepath.Dir(manifest), metadata.Composition))
		if err != nil {
			t.Errorf("%s: %v", manifest, err)
			continue
		}
		var blocks []json.RawMessage
		if err := json.Unmarshal(composition, &blocks); err != nil {
			t.Errorf("%s: composition must be a JSON array: %v", manifest, err)
		}
	}
}
