package componentbuilder

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"testing"

	"mitoderm.local/service/internal/entityversion"
	"mitoderm.local/service/internal/projectconfig"
)

// Exercise the real component facades through the unchanged copy/publication flow.
// All writes go to a temporary configured project, never to the application's versions.
func TestApplicationComponentsUsePublishableStandard(t *testing.T) {
	const application = "mitoderm_fr"
	components := filepath.Join("..", "..", "..", application, "src", "app", "components")
	identities, err := filepath.Glob(filepath.Join(components, "*", "identity.json"))
	if err != nil || len(identities) == 0 {
		t.Fatalf("component fixtures unavailable: %s: %v", application, err)
	}
	for _, identityFile := range identities {
		dir := filepath.Dir(identityFile)
		id := filepath.Base(dir)
		t.Run(application+"/"+id, func(t *testing.T) {
			data, err := os.ReadFile(identityFile)
			if err != nil {
				t.Fatal(err)
			}
			var passport entityversion.Passport
			if err := json.Unmarshal(data, &passport); err != nil {
				t.Fatal(err)
			}
			if err := passport.Validate(); err != nil {
				t.Fatal(err)
			}
			template, templateErr := os.ReadFile(filepath.Join(dir, "index.template.ts"))
			if templateErr == nil {
				development, err := os.ReadFile(filepath.Join(dir, "index.ts"))
				if err != nil {
					t.Fatal(err)
				}
				expected, err := renderComponentIndex(string(template), passport.Versions)
				if err != nil {
					t.Fatal(err)
				}
				if string(development) != expected {
					t.Fatal("development facade differs from the template generator")
				}
			} else if !os.IsNotExist(templateErr) {
				t.Fatal(templateErr)
			}
			manifests, err := filepath.Glob(filepath.Join(dir, "v*", "version.json"))
			if err != nil || len(manifests) == 0 {
				t.Fatal("missing version manifests", err)
			}
			for _, manifest := range manifests {
				metadata, err := os.ReadFile(manifest)
				if err != nil {
					t.Fatal(err)
				}
				var version projectconfig.Version
				if err := json.Unmarshal(metadata, &version); err != nil {
					t.Fatal(err)
				}
				if version.Entry != "Component.tsx" {
					t.Fatalf("%s: entry must be Component.tsx, got %s", manifest, version.Entry)
				}
				for _, name := range []string{"Component.tsx", "Component.dict.ts"} {
					if _, err := os.Stat(filepath.Join(filepath.Dir(manifest), name)); err != nil {
						t.Fatal(err)
					}
				}
			}
			root := configuredManagementFixture(t)
			base := "workspace/blocks/" + id
			writeBuilderFile(t, root, base+"/identity.json", string(data))
			source := passport.RecommendedVersion
			for _, name := range []string{"index.ts", "index.template.ts"} {
				content, err := os.ReadFile(filepath.Join(dir, name))
				if os.IsNotExist(err) && name == "index.template.ts" {
					continue
				}
				if err != nil {
					t.Fatal(err)
				}
				writeBuilderFile(t, root, base+"/"+name, string(content))
			}
			for _, published := range passport.Versions {
				for _, name := range []string{"version.json", "Component.tsx", "Component.dict.ts", "useVersion.ts"} {
					content, err := os.ReadFile(filepath.Join(dir, published, name))
					if os.IsNotExist(err) && name == "useVersion.ts" {
						continue
					}
					if err != nil {
						t.Fatal(err)
					}
					writeBuilderFile(t, root, base+"/"+published+"/"+name, string(content))
				}
			}
			target, err := PrepareVersion(root, id, source)
			if err != nil {
				t.Fatal(err)
			}
			if err := RegisterVersion(root, id, target); err != nil {
				t.Fatal(err)
			}
			updated, err := entityversion.New(root).Read(projectconfig.ComponentKind, id)
			if err != nil {
				t.Fatal(err)
			}
			if updated.RecommendedVersion != passport.RecommendedVersion || !reflect.DeepEqual(updated.Versions, append(passport.Versions, target)) {
				t.Fatalf("publication changed existing choices: %+v", updated)
			}
			index, _ := os.ReadFile(filepath.Join(root, base, "index.ts"))
			if err := RegisterVersion(root, id, target); err != nil {
				t.Fatal(err)
			}
			repeated, _ := os.ReadFile(filepath.Join(root, base, "index.ts"))
			if string(index) != string(repeated) {
				t.Fatal("retry changed facade")
			}
		})
	}
}
