package contextworkspace

import "testing"

func TestMarkdownPrecedesChildBranchesAtEveryLevel(t *testing.T) {
	_, catalog := testCatalog(t)
	tree := selectedTree(t, catalog)
	for _, test := range []struct{ parent, document, branch string }{
		{".", "README.md", "mitoderm_fr"},
		{"mitoderm_fr", "mitoderm_fr/README.md", "mitoderm_fr/src"},
		{"mitoderm_fr/src/app/components", "mitoderm_fr/src/app/components/GUIDELINES.md", "mitoderm_fr/src/app/components/SceneNavMenu"},
	} {
		parent := nodeAtPath(t, tree, test.parent)
		document := nodeAtPath(t, tree, test.document)
		branch := nodeAtPath(t, tree, test.branch)
		documentIndex, branchIndex := -1, -1
		for index, id := range parent.ChildIDs {
			if id == document.ID {
				documentIndex = index
			}
			if id == branch.ID {
				branchIndex = index
			}
		}
		if documentIndex < 0 || branchIndex < 0 || documentIndex > branchIndex {
			t.Errorf("Markdown must precede branches under %s: children=%v", test.parent, parent.ChildIDs)
		}
	}
}
