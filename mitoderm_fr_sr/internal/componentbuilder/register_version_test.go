package componentbuilder

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestRegisterVersionPreservesFacadeAndIsIdempotent(t *testing.T) {
	root := configuredManagementFixture(t)
	facade := `import { Component as V1 } from "./v1/Component";
import { dictionary } from "./v1/Component.dict";
const versions = () => ({ v1: { Component: V1, dictionary } });
export const keep = "unchanged";`
	writeBuilderFile(t, root, "workspace/blocks/component_old/index.ts", facade)
	writeBuilderFile(t, root, "workspace/blocks/component_old/v2/Component.tsx", "export function Component() { return null; }")
	writeBuilderFile(t, root, "workspace/blocks/component_old/v2/Component.dict.ts", "export const dictionary = {};")
	if err := RegisterVersion(root, "component_old", "v2"); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(root, "workspace/blocks/component_old/index.ts")
	first, _ := os.ReadFile(file)
	if !strings.Contains(string(first), "./v2/Component") || !strings.Contains(string(first), `export const keep = "unchanged"`) {
		t.Fatal(string(first))
	}
	if err := RegisterVersion(root, "component_old", "v2"); err != nil {
		t.Fatal(err)
	}
	second, _ := os.ReadFile(file)
	if string(first) != string(second) {
		t.Fatal("duplicate registration")
	}
}
func TestRegisterRejectsUnsupportedFacadeWithoutMutation(t *testing.T) {
	root := configuredManagementFixture(t)
	writeBuilderFile(t, root, "workspace/blocks/component_old/index.ts", "export const versions = unknown;")
	if err := RegisterVersion(root, "component_old", "v1"); err == nil {
		t.Fatal("unsupported facade accepted")
	}
}

func TestRegisterTemplateVersionRendersAllPublishedVersions(t *testing.T) {
	root := configuredManagementFixture(t)
	base := "workspace/blocks/component_old"
	writeBuilderFile(t, root, base+"/identity.json", `{"schemaVersion":1,"id":"component_old","kind":"component","recommendedVersion":"v1","nextVersionNumber":3,"versions":["v1"]}`)
	writeBuilderFile(t, root, base+"/index.template.ts", testComponentTemplate)
	writeBuilderFile(t, root, base+"/index.ts", "previous facade must not be parsed")
	writeBuilderFile(t, root, base+"/v2/Component.tsx", "export function Component() { return null; }")
	writeBuilderFile(t, root, base+"/v2/Component.dict.ts", "export const dictionary = {};")
	writeBuilderFile(t, root, base+"/v2/version.json", `{"schemaVersion":1,"version":"v2","entry":"Component.tsx"}`)
	for _, version := range []string{"v1", "v2"} {
		writeBuilderFile(t, root, base+"/"+version+"/useVersion.ts", "export { Component } from \"./Component\";\nexport { dictionary } from \"./Component.dict\";\n")
	}
	if err := RegisterVersion(root, "component_old", "v2"); err != nil {
		t.Fatal(err)
	}
	index, err := os.ReadFile(filepath.Join(root, base, "index.ts"))
	if err != nil {
		t.Fatal(err)
	}
	for _, expected := range []string{`./v1/useVersion`, `./v2/useVersion`, `V1.Component`, `V2.dictionary`, `"previous facade`} {
		if expected == `"previous facade` {
			if strings.Contains(string(index), "previous facade") {
				t.Fatal("previous facade became generated content")
			}
		} else if !strings.Contains(string(index), expected) {
			t.Fatalf("missing %q:\n%s", expected, index)
		}
	}
	identity, _ := os.ReadFile(filepath.Join(root, base, "identity.json"))
	if !strings.Contains(string(identity), `"v2"`) {
		t.Fatal("target version was not published")
	}
	if err := RegisterVersion(root, "component_old", "v2"); err != nil {
		t.Fatal(err)
	}
	repeated, _ := os.ReadFile(filepath.Join(root, base, "index.ts"))
	if string(index) != string(repeated) {
		t.Fatal("template registration is not idempotent")
	}
}
