package contextworkspace

import (
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"os"
	"path/filepath"
	"testing"
)

const testProjectConfig = `{"schemaVersion":1,"paths":{"componentsRoot":"src/app/components","pagesRoot":"src/app/pages","routes":"src/app/routing/routes.json","componentTemplate":"templates/component","pageTemplate":"templates/page","legacyVersions":"src/app/versioning/component-versions.json"},"entityFiles":{"manifest":"entity.json","versionManifest":"version.json","composition":"components-list.json","agentContext":"agent-context.json","previewFixtures":"preview-fixtures.json","identity":"identity.json","guidelines":"GUIDELINES.md"}}`

func putTestFile(t *testing.T, root, name, content string) {
	t.Helper()
	full := filepath.Join(root, filepath.FromSlash(name))
	if err := os.MkdirAll(filepath.Dir(full), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(full, []byte(content), 0644); err != nil {
		t.Fatal(err)
	}
}

func testCatalog(t *testing.T) (string, *Catalog) {
	t.Helper()
	root := t.TempDir()
	putTestFile(t, root, "README.md", "application")
	putTestFile(t, root, "mitoderm_fr/README.md", "frontend")
	putTestFile(t, root, "mitoderm_fr/src/app/config/project.json", testProjectConfig)
	putTestFile(t, root, "mitoderm_fr/src/app/config/README.md", "configuration")
	putTestFile(t, root, "mitoderm_fr/src/app/components/GUIDELINES.md", "shared components")
	putTestFile(t, root, "mitoderm_fr/src/app/components/SceneNavMenu/identity.json", `{"id":"SceneNavMenu","kind":"component"}`)
	putTestFile(t, root, "mitoderm_fr/src/app/components/SceneNavMenu/GUIDELINE.md", "local component")
	putTestFile(t, root, "mitoderm_fr/src/app/components/SceneNavMenu/navigation.context.md", "navigation context")
	putTestFile(t, root, "mitoderm_fr/src/app/components/SceneNavMenu/random.md", "not indexed")
	putTestFile(t, root, "mitoderm_fr/src/app/components/SceneNavMenu/notes.txt", "not markdown")
	putTestFile(t, root, "mitoderm_fr/src/app/components/SceneNavMenu/v1/agent-context.json", `{"componentId":"SceneNavMenu","version":"v1","relatedComponents":[{"componentId":"TestAnimationComponent","version":"v1","role":"scene-controller"}],"prompts":[]}`)
	putTestFile(t, root, "mitoderm_fr/src/app/components/TestAnimationComponent/identity.json", `{"id":"TestAnimationComponent","kind":"component"}`)
	putTestFile(t, root, "mitoderm_fr/src/app/components/TestAnimationComponent/GUIDELINE.md", "related component")
	putTestFile(t, root, "mitoderm_fr/src/app/components/TestAnimationComponent/v1/agent-context.json", `{"componentId":"TestAnimationComponent","version":"v1","prompts":[]}`)
	putTestFile(t, root, "mitoderm_fr/src/app/pages/GUIDELINES.md", "shared pages")
	putTestFile(t, root, "mitoderm_fr/src/app/pages/video-scene-test/identity.json", `{"id":"video-scene-test","kind":"page"}`)
	putTestFile(t, root, "mitoderm_fr/src/app/pages/video-scene-test/GUIDELINE.md", "local page")
	putTestFile(t, root, "mitoderm_fr/src/app/pages/video-scene-test/v1/components-list.json", `[{"key":"SceneNavMenu","componentId":"SceneNavMenu"}]`)
	putTestFile(t, root, "mitoderm_fr/src/app/pages/video-scene-test/v1/agent-context.json", `{"kind":"page","entityId":"video-scene-test","version":"v1","prompts":[]}`)
	putTestFile(t, root, "mitoderm_fr_sr/README.md", "service")
	putTestFile(t, root, "mitoderm_fr/node_modules/private/secret.context.md", "excluded")
	putTestFile(t, root, "mitoderm_fr/.agent-context/request/secret.context.md", "excluded")
	catalog, err := NewCatalog(root)
	if err != nil {
		t.Fatal(err)
	}
	return root, catalog
}

func selectedTree(t *testing.T, catalog *Catalog) TreeResponse {
	t.Helper()
	tree, err := catalog.Tree(Selection{
		Kind: "component", ID: "SceneNavMenu", Version: "v1",
		SourceFile: "src/app/pages/video-scene-test/v1/components-list.json", BlockKey: "SceneNavMenu",
	})
	if err != nil {
		t.Fatal(err)
	}
	return tree
}

func nodeAtPath(t *testing.T, tree TreeResponse, name string) Node {
	t.Helper()
	for _, node := range tree.Nodes {
		if node.Path == name {
			return node
		}
	}
	t.Fatalf("node %q not found", name)
	return Node{}
}

func relationOfType(node Node, kind string) *Relation {
	for index := range node.Relations {
		if node.Relations[index].Type == kind {
			return &node.Relations[index]
		}
	}
	return nil
}

func TestTreeUsesRealPathsAndSeparateContextRelations(t *testing.T) {
	_, catalog := testCatalog(t)
	tree := selectedTree(t, catalog)
	if tree.SchemaVersion != 1 || tree.RootID == "" || tree.SelectedNodeID == "" || len(tree.Warnings) != 0 {
		t.Fatalf("unexpected tree metadata: %+v", tree)
	}
	selected := nodeAtPath(t, tree, "mitoderm_fr/src/app/components/SceneNavMenu/v1")
	entity := nodeAtPath(t, tree, "mitoderm_fr/src/app/components/SceneNavMenu")
	page := nodeAtPath(t, tree, "mitoderm_fr/src/app/pages/video-scene-test/v1")
	if tree.SelectedNodeID != selected.ID || selected.Kind != "component-version" || selected.ParentID != entity.ID {
		t.Fatalf("selection does not follow the physical tree: %+v", selected)
	}
	if selected.ParentID == page.ID {
		t.Fatal("page became a physical parent of a component")
	}
	owner := relationOfType(selected, "owner")
	if owner == nil || owner.TargetID != page.ID {
		t.Fatalf("owner relation: %+v", selected.Relations)
	}
	shared := relationOfType(selected, "shared-guideline")
	sharedNode := nodeAtPath(t, tree, "mitoderm_fr/src/app/components/GUIDELINES.md")
	if shared == nil || shared.TargetID != sharedNode.ID {
		t.Fatalf("shared relation: %+v", selected.Relations)
	}
	local := relationOfType(selected, "local-guideline")
	localNode := nodeAtPath(t, tree, "mitoderm_fr/src/app/components/SceneNavMenu/GUIDELINE.md")
	if local == nil || local.TargetID != localNode.ID {
		t.Fatalf("local relation: %+v", selected.Relations)
	}
	related := relationOfType(selected, "related-component")
	relatedNode := nodeAtPath(t, tree, "mitoderm_fr/src/app/components/TestAnimationComponent/v1")
	if related == nil || related.TargetID != relatedNode.ID || related.Role != "scene-controller" {
		t.Fatalf("related relation: %+v", selected.Relations)
	}
	if localNode.DocumentID == "" || localNode.Role != "guideline" || sharedNode.Role != "shared-guideline" {
		t.Fatalf("document roles: local=%+v shared=%+v", localNode, sharedNode)
	}
	nodeAtPath(t, tree, "mitoderm_fr/src/app/components/SceneNavMenu/navigation.context.md")
	for _, excluded := range []string{
		"mitoderm_fr/src/app/components/SceneNavMenu/random.md",
		"mitoderm_fr/src/app/components/SceneNavMenu/notes.txt",
		"mitoderm_fr/node_modules/private/secret.context.md",
		"mitoderm_fr/.agent-context/request/secret.context.md",
	} {
		for _, node := range tree.Nodes {
			if node.Path == excluded {
				t.Fatalf("excluded path was indexed: %s", excluded)
			}
		}
	}
}

func TestTreeDoesNotGuessOwnerAndValidatesSelection(t *testing.T) {
	_, catalog := testCatalog(t)
	withoutOwner, err := catalog.Tree(Selection{Kind: "component", ID: "SceneNavMenu", Version: "v1"})
	if err != nil {
		t.Fatal(err)
	}
	selected := nodeAtPath(t, withoutOwner, "mitoderm_fr/src/app/components/SceneNavMenu/v1")
	if relationOfType(selected, "owner") != nil {
		t.Fatal("owner was guessed")
	}
	missing, err := catalog.Tree(Selection{Kind: "component", ID: "SceneNavMenu", Version: "v1", SourceFile: "src/app/pages/video-scene-test/v1/components-list.json", BlockKey: "missing"})
	if err != nil || len(missing.Warnings) == 0 || missing.Warnings[0].Code != "owner_not_found" {
		t.Fatalf("missing owner: tree=%+v err=%v", missing, err)
	}
	for _, selection := range []Selection{
		{Kind: "component", ID: "../SceneNavMenu", Version: "v1"},
		{Kind: "component", ID: "SceneNavMenu", Version: "../v1"},
		{Kind: "unknown", ID: "SceneNavMenu", Version: "v1"},
		{Kind: "component", ID: "SceneNavMenu", Version: "v1", SourceFile: "../outside/components-list.json", BlockKey: "SceneNavMenu"},
	} {
		if _, err = catalog.Tree(selection); !errors.Is(err, ErrInvalid) {
			t.Fatalf("accepted invalid selection %+v: %v", selection, err)
		}
	}
	if _, err = catalog.Tree(Selection{Kind: "component", ID: "Missing", Version: "v1"}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("missing selection: %v", err)
	}
}

func TestChildrenAndMarkdownContent(t *testing.T) {
	_, catalog := testCatalog(t)
	tree := selectedTree(t, catalog)
	entity := nodeAtPath(t, tree, "mitoderm_fr/src/app/components/SceneNavMenu")
	children, err := catalog.Children(entity.ID)
	if err != nil {
		t.Fatal(err)
	}
	paths := map[string]bool{}
	for _, node := range children.Nodes {
		paths[node.Path] = true
	}
	for _, expected := range []string{
		"mitoderm_fr/src/app/components/SceneNavMenu/GUIDELINE.md",
		"mitoderm_fr/src/app/components/SceneNavMenu/navigation.context.md",
		"mitoderm_fr/src/app/components/SceneNavMenu/v1",
	} {
		if !paths[expected] {
			t.Errorf("missing child %s: %+v", expected, children.Nodes)
		}
	}
	local := nodeAtPath(t, tree, "mitoderm_fr/src/app/components/SceneNavMenu/GUIDELINE.md")
	document, err := catalog.Document(local.DocumentID)
	if err != nil {
		t.Fatal(err)
	}
	hash := sha256.Sum256([]byte("local component"))
	if document.Content != "local component" || document.Revision != "sha256:"+hex.EncodeToString(hash[:]) || document.Size != len("local component") || document.MediaType != "text/markdown; charset=utf-8" {
		t.Fatalf("document: %+v", document)
	}
	if document.Capabilities.Edit || document.Capabilities.CreateSibling {
		t.Fatalf("write capabilities enabled: %+v", document.Capabilities)
	}
	again, err := catalog.Document(local.DocumentID)
	if err != nil || again.Revision != document.Revision {
		t.Fatalf("unstable revision: %+v, %v", again, err)
	}
}

func TestDocumentRejectsUnindexedTraversalSymlinkAndInvalidText(t *testing.T) {
	root, catalog := testCatalog(t)
	encoded := func(value string) string { return "d_" + base64.RawURLEncoding.EncodeToString([]byte(value)) }
	for _, id := range []string{"not-base64", encoded("../outside.md"), encoded("mitoderm_fr/src/app/components/SceneNavMenu/random.md"), encoded("mitoderm_fr/src/app/components/SceneNavMenu/notes.txt")} {
		if _, err := catalog.Document(id); !errors.Is(err, ErrInvalid) && !errors.Is(err, ErrNotFound) {
			t.Fatalf("accepted document %q: %v", id, err)
		}
	}
	outside := filepath.Join(t.TempDir(), "outside.md")
	if err := os.WriteFile(outside, []byte("outside"), 0600); err != nil {
		t.Fatal(err)
	}
	link := filepath.Join(root, "mitoderm_fr/src/app/components/SceneNavMenu/escape.context.md")
	if err := os.Symlink(outside, link); err != nil {
		t.Fatal(err)
	}
	if _, err := catalog.Document(encoded("mitoderm_fr/src/app/components/SceneNavMenu/escape.context.md")); !errors.Is(err, ErrNotFound) {
		t.Fatalf("symlink accepted: %v", err)
	}
	invalidPath := "mitoderm_fr/src/app/components/SceneNavMenu/invalid.context.md"
	putTestFile(t, root, invalidPath, "valid")
	if err := os.WriteFile(filepath.Join(root, filepath.FromSlash(invalidPath)), []byte{0xff, 0xfe}, 0644); err != nil {
		t.Fatal(err)
	}
	if _, err := catalog.Document(encoded(invalidPath)); !errors.Is(err, ErrInvalidText) {
		t.Fatalf("invalid UTF-8 accepted: %v", err)
	}
}
