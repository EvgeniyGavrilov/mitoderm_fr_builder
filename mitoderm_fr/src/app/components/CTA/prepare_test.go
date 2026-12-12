package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func writeFixture(t *testing.T, root, name, text string) {
	t.Helper()
	file := filepath.Join(root, name)
	if err := os.MkdirAll(filepath.Dir(file), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, []byte(text), 0644); err != nil {
		t.Fatal(err)
	}
}
func prepareFixture(t *testing.T) (string, copyPlan) {
	t.Helper()
	root := t.TempDir()
	source := "src/app/components/CTA"
	template, err := os.ReadFile("index.template.ts")
	if err != nil {
		t.Fatal(err)
	}
	writeFixture(t, root, source+"/index.template.ts", string(template))
	writeFixture(t, root, source+"/index.ts", "DO NOT READ OR REWRITE THIS FACADE")
	writeFixture(t, root, source+"/identity.json", `{"id":"CTA","kind":"component","versions":["v1","v2"],"recommendedVersion":"v2","nextVersionNumber":3,"custom":"keep"}`)
	writeFixture(t, root, source+"/GUIDELINE.md", "keep this")
	for _, version := range []string{"v1", "v2"} {
		module, err := os.ReadFile(filepath.Join(version, "useVersion.ts"))
		if err != nil {
			t.Fatal(err)
		}
		writeFixture(t, root, source+"/"+version+"/useVersion.ts", string(module))
		writeFixture(t, root, source+"/"+version+"/Component.tsx", "export const Component = () => null;")
		writeFixture(t, root, source+"/"+version+"/Component.dict.ts", "export const dictionary = {};")
		writeFixture(t, root, source+"/"+version+"/assets/image.webp", "asset contents")
		if err := os.MkdirAll(filepath.Join(root, source, version, "empty-assets"), 0755); err != nil {
			t.Fatal(err)
		}
	}
	return root, copyPlan{Versions: []string{"v1", "v2"}, SourceDir: source, TargetDir: "client/" + source, CopyPaths: []string{"GUIDELINE.md", "identity.json", "index.ts", "index.template.ts", "v1", "v2"}}
}

func TestPrepareSelectedVersionsAndPreserveSources(t *testing.T) {
	root, plan := prepareFixture(t)
	for _, selected := range [][]string{{"v2", "v1", "v2"}, {"v2"}, {"v1"}} {
		plan.Versions = selected
		if err := prepare(root, plan, "identity.json", "client"); err != nil {
			t.Fatal(err)
		}
		index, err := os.ReadFile(filepath.Join(root, plan.TargetDir, "index.ts"))
		if err != nil {
			t.Fatal(err)
		}
		first := "v1"
		if !slicesContains(selected, "v1") {
			first = "v2"
		}
		compatibilityExport := `export { dictionary as cTADictionary } from "./` + first + `/useVersion";`
		if !strings.Contains(string(index), compatibilityExport) {
			t.Fatalf("wrong compatibility export: %s", index)
		}
		for _, version := range []string{"v1", "v2"} {
			included := slicesContains(selected, version)
			if strings.Contains(string(index), `import * as V`+strings.TrimPrefix(version, "v")+` from "./`+version+`/useVersion";`) != included {
				t.Fatalf("wrong imports: %s", index)
			}
			_, err := os.Stat(filepath.Join(root, plan.TargetDir, version))
			if included && err != nil || !included && !os.IsNotExist(err) {
				t.Fatalf("wrong copied directory %s: %v", version, err)
			}
		}
		raw, _ := os.ReadFile(filepath.Join(root, plan.TargetDir, "identity.json"))
		var passport map[string]any
		if err := json.Unmarshal(raw, &passport); err != nil {
			t.Fatal(err)
		}
		if passport["custom"] != "keep" {
			t.Fatal("lost extra metadata")
		}
		if len(selected) == 1 && passport["recommendedVersion"] != selected[0] {
			t.Fatal("recommendation points outside prepared versions")
		}
		before := string(index)
		if err := prepare(root, plan, "identity.json", "client"); err != nil {
			t.Fatal(err)
		}
		again, _ := os.ReadFile(filepath.Join(root, plan.TargetDir, "index.ts"))
		if string(again) != before {
			t.Fatal("non-deterministic preparation")
		}
	}
	original, _ := os.ReadFile(filepath.Join(root, plan.SourceDir, "index.ts"))
	if string(original) != "DO NOT READ OR REWRITE THIS FACADE" {
		t.Fatal("changed source index")
	}
	raw, _ := os.ReadFile(filepath.Join(root, plan.SourceDir, "identity.json"))
	var passport struct{ Versions []string }
	_ = json.Unmarshal(raw, &passport)
	if !reflect.DeepEqual(passport.Versions, []string{"v1", "v2"}) {
		t.Fatal("changed source passport")
	}
	copied, _ := os.ReadFile(filepath.Join(root, plan.TargetDir, "v1/assets/image.webp"))
	if string(copied) != "asset contents" {
		t.Fatal("lost nested resource")
	}
	if info, err := os.Stat(filepath.Join(root, plan.TargetDir, "v1/empty-assets")); err != nil || !info.IsDir() {
		t.Fatal("lost empty directory", err)
	}
}

func slicesContains(values []string, wanted string) bool {
	for _, value := range values {
		if value == wanted {
			return true
		}
	}
	return false
}

func TestInvalidPreparationDoesNotReplacePreviousOutput(t *testing.T) {
	for _, problem := range []string{"missing-marker", "duplicate-marker", "filled-template", "missing-template", "missing-entry", "unpublished", "source-target"} {
		t.Run(problem, func(t *testing.T) {
			root, plan := prepareFixture(t)
			if err := prepare(root, plan, "identity.json", "client"); err != nil {
				t.Fatal(err)
			}
			output := filepath.Join(root, plan.TargetDir, "index.ts")
			before, _ := os.ReadFile(output)
			switch problem {
			case "missing-marker":
				writeFixture(t, root, plan.SourceDir+"/index.template.ts", "no markers")
			case "duplicate-marker":
				writeFixture(t, root, plan.SourceDir+"/index.template.ts", "// @imports_start\n// @imports_start\n// @imports_end")
			case "filled-template":
				data, _ := os.ReadFile(filepath.Join(root, plan.SourceDir, "index.template.ts"))
				writeFixture(t, root, plan.SourceDir+"/index.template.ts", strings.Replace(string(data), "// @imports_start", "// @imports_start\nimport Old from './v1/Old';", 1))
			case "missing-template":
				if err := os.Remove(filepath.Join(root, plan.SourceDir, "index.template.ts")); err != nil {
					t.Fatal(err)
				}
			case "missing-entry":
				if err := os.Remove(filepath.Join(root, plan.SourceDir, "v2/useVersion.ts")); err != nil {
					t.Fatal(err)
				}
			case "unpublished":
				plan.Versions = []string{"v99"}
			case "source-target":
				plan.TargetDir = plan.SourceDir
			}
			if err := prepare(root, plan, "identity.json", "client"); err == nil {
				t.Fatal("accepted invalid input")
			}
			after, _ := os.ReadFile(output)
			if string(after) != string(before) {
				t.Fatal("damaged previous result")
			}
		})
	}
}

func TestDevelopmentAndPreparedIndexesMatch(t *testing.T) {
	root, plan := prepareFixture(t)
	if err := prepareDevelopment(root, plan.SourceDir, "identity.json"); err != nil {
		t.Fatal(err)
	}
	development, err := os.ReadFile(filepath.Join(root, plan.SourceDir, "index.ts"))
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(development), "DO NOT READ") {
		t.Fatal("development index was not regenerated")
	}
	if err := prepare(root, plan, "identity.json", "client"); err != nil {
		t.Fatal(err)
	}
	prepared, err := os.ReadFile(filepath.Join(root, plan.TargetDir, "index.ts"))
	if err != nil {
		t.Fatal(err)
	}
	if string(development) != string(prepared) {
		t.Fatalf("different facade generators:\n%s\n---\n%s", development, prepared)
	}
	for _, expected := range []string{
		`import * as V1 from "./v1/useVersion";`,
		`import * as V2 from "./v2/useVersion";`,
		`v1: { Component: V1.Component, dictionary: V1.dictionary },`,
		`v2: { Component: V2.Component, dictionary: V2.dictionary },`,
	} {
		if !strings.Contains(string(development), expected) {
			t.Fatalf("missing %q:\n%s", expected, development)
		}
	}
}
