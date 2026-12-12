package componentbuilder

import (
	"strings"
	"testing"
)

const testComponentTemplate = `// @imports_start
// @imports_end
const versions = () => ({
  // @versions_start
  // @versions_end
});
export { dictionary as testDictionary } from "./{{firstVersion}}/useVersion";
`

func TestRenderComponentIndexFromVersionModules(t *testing.T) {
	index, err := renderComponentIndex(testComponentTemplate, []string{"v2", "v1", "v2"})
	if err != nil {
		t.Fatal(err)
	}
	for _, line := range []string{
		`import * as V1 from "./v1/useVersion";`,
		`import * as V2 from "./v2/useVersion";`,
		`v1: { Component: V1.Component, dictionary: V1.dictionary },`,
		`v2: { Component: V2.Component, dictionary: V2.dictionary },`,
		`export { dictionary as testDictionary } from "./v1/useVersion";`,
	} {
		if !strings.Contains(index, line) {
			t.Fatalf("missing %q in:\n%s", line, index)
		}
	}
	if strings.Count(index, "./v2/useVersion") != 1 {
		t.Fatalf("duplicate or missing v2 import:\n%s", index)
	}
}

func TestRenderComponentIndexRetargetsExportsForSubset(t *testing.T) {
	index, err := renderComponentIndex(testComponentTemplate, []string{"v2"})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(index, "./v1/") || !strings.Contains(index, `from "./v2/useVersion"`) {
		t.Fatal(index)
	}
}

func TestRenderComponentIndexRejectsInvalidInput(t *testing.T) {
	for _, test := range []struct {
		name     string
		template string
		versions []string
	}{
		{"empty", testComponentTemplate, nil},
		{"version", testComponentTemplate, []string{"v01"}},
		{"markers", "no markers", []string{"v1"}},
		{"filled", strings.Replace(testComponentTemplate, "// @imports_start", "// @imports_start\nold import", 1), []string{"v1"}},
	} {
		t.Run(test.name, func(t *testing.T) {
			if _, err := renderComponentIndex(test.template, test.versions); err == nil {
				t.Fatal("accepted invalid facade input")
			}
		})
	}
}
