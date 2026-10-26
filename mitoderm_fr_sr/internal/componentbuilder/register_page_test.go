package componentbuilder

import (
	"encoding/json"
	"mitoderm.local/service/internal/entityversion"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestRegisterCopiedPageFacades(t *testing.T) {
	for _, id := range []string{"Home", "ArticleDetail", "Journal", "ProductDetail", "ProductExocellMask", "Legal"} {
		t.Run(id, func(t *testing.T) {
			root := configuredManagementFixture(t)
			source := "../../../mitoderm_fr/src/app/pages/" + id
			index, err := os.ReadFile(filepath.Join(source, "index.ts"))
			if err != nil {
				t.Fatal(err)
			}
			metadata, err := os.ReadFile(filepath.Join(source, "v1/version.json"))
			if err != nil {
				t.Fatal(err)
			}
			var manifest projectconfig.Version
			if err = json.Unmarshal(metadata, &manifest); err != nil {
				t.Fatal(err)
			}
			base := "workspace/screens/" + id
			writeBuilderFile(t, root, base+"/identity.json", `{"schemaVersion":1,"id":"`+id+`","kind":"page","recommendedVersion":"v1","nextVersionNumber":3,"versions":["v1"]}`)
			writeBuilderFile(t, root, base+"/index.ts", string(index))
			manifest.Version = "v2"
			data, _ := json.Marshal(manifest)
			writeBuilderFile(t, root, base+"/v2/version.json", string(data))
			writeBuilderFile(t, root, base+"/v2/"+manifest.Entry, "export {}")
			if err := RegisterPageVersion(root, id, "v1", "v2"); err != nil {
				t.Fatal(err)
			}
			first, _ := os.ReadFile(filepath.Join(root, base, "index.ts"))
			if !strings.Contains(string(first), "./v2/") || !strings.Contains(string(first), "v2:") {
				t.Fatal(string(first))
			}
			if err := RegisterPageVersion(root, id, "v1", "v2"); err != nil {
				t.Fatal(err)
			}
			second, _ := os.ReadFile(filepath.Join(root, base, "index.ts"))
			if string(first) != string(second) {
				t.Fatal("duplicate registration")
			}
			passport, err := entityversion.New(root).Read(projectconfig.PageKind, id)
			if err != nil || len(passport.Versions) != 2 || passport.RecommendedVersion != "v1" {
				t.Fatal(passport, err)
			}
		})
	}
}
