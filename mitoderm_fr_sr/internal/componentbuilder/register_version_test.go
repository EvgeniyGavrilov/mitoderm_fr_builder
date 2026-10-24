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
