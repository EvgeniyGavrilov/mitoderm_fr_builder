package projectconfig

import "testing"

func TestTypedVersionLocationUsesConfiguredPaths(t *testing.T) {
	config := validConfig()
	config.Paths.PagesRoot = "workspace/screens"
	config.Paths.ComponentsRoot = "workspace/blocks"
	config.EntityFiles.Identity = "id.json"
	config.EntityFiles.AgentContext = "context.json"
	config.EntityFiles.Guidelines = "RULES.md"
	page, err := config.LocateVersion(PageKind, "Home", "v2")
	if err != nil {
		t.Fatal(err)
	}
	if page.VersionRoot != "workspace/screens/Home/v2" || page.ContextPath != "workspace/screens/Home/v2/context.json" || page.IdentityPath != "workspace/screens/Home/id.json" || page.GuidelinePath != "workspace/screens/RULES.md" {
		t.Fatal(page)
	}
	component, err := config.LocateVersion(ComponentKind, "Hero", "v1")
	if err != nil || component.VersionRoot != "workspace/blocks/Hero/v1" {
		t.Fatal(component, err)
	}
	for _, test := range []struct {
		kind        EntityKind
		id, version string
	}{{"unknown", "Home", "v1"}, {PageKind, "../Home", "v1"}, {PageKind, "Home", "../v1"}} {
		if _, err := config.LocateVersion(test.kind, test.id, test.version); err == nil {
			t.Fatal("unsafe location accepted", test)
		}
	}
}
