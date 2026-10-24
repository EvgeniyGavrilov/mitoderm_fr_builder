package doccheck

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func put(t *testing.T, root, name, text string) {
	t.Helper()
	file := filepath.Join(root, name)
	if err := os.MkdirAll(filepath.Dir(file), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, []byte(text), 0644); err != nil {
		t.Fatal(err)
	}
}

func TestNavigationAndReadOnlyCheck(t *testing.T) {
	root := t.TempDir()
	put(t, root, "README.md", "# Root\n")
	put(t, root, "frontend/README.md", "# Frontend\n")
	put(t, root, "frontend/components/GUIDELINES.md", "# Components\n")
	put(t, root, "frontend/components/Card/GUIDELINE.md", "# Card\n")
	report, err := Check(root, false)
	if err != nil || len(report.Problems) != 4 {
		t.Fatalf("initial check: %+v, %v", report, err)
	}
	data, _ := os.ReadFile(filepath.Join(root, "README.md"))
	if string(data) != "# Root\n" {
		t.Fatal("check modified content")
	}
	report, err = Check(root, true)
	if err != nil || len(report.Problems) != 0 || report.Count != 4 {
		t.Fatalf("write: %+v, %v", report, err)
	}
	card, _ := os.ReadFile(filepath.Join(root, "frontend/components/Card/GUIDELINE.md"))
	if !strings.Contains(string(card), "[Родительский раздел](../GUIDELINES.md)") {
		t.Fatal(string(card))
	}
	parent, _ := os.ReadFile(filepath.Join(root, "frontend/components/GUIDELINES.md"))
	if !strings.Contains(string(parent), "[Card/GUIDELINE.md](Card/GUIDELINE.md)") {
		t.Fatal(string(parent))
	}
	before := string(card)
	report, err = Check(root, true)
	after, _ := os.ReadFile(filepath.Join(root, "frontend/components/Card/GUIDELINE.md"))
	if err != nil || len(report.Problems) != 0 || string(after) != before {
		t.Fatal("write is not idempotent")
	}
	report, err = Check(root, false)
	if err != nil || len(report.Problems) != 0 {
		t.Fatalf("final check: %+v, %v", report, err)
	}
}

func TestLinksAndExcludedDirectories(t *testing.T) {
	root := t.TempDir()
	put(t, root, "asset name.txt", "asset")
	put(t, root, "README.md", "# Root\n[asset](asset%20name.txt)\n[external](https://example.com/missing)\n[anchor](#heading)\n[missing](missing.md)\n[outside](../outside.md)\n```md\n[example](example.md)\n```\n")
	for _, folder := range []string{"node_modules", "agent-data", ".agent-context", ".git", "dist"} {
		put(t, root, folder+"/ignored.md", "[broken](no.md)")
	}
	report, err := Check(root, true)
	if err != nil || report.Count != 1 || len(report.Problems) != 2 {
		t.Fatalf("links: %+v, %v", report, err)
	}
	for _, problem := range report.Problems {
		if !strings.Contains(problem, "missing.md") && !strings.Contains(problem, "outside.md") {
			t.Fatal(problem)
		}
	}
}

func TestPrimaryDocumentsHaveNoParentCycle(t *testing.T) {
	root := t.TempDir()
	for _, name := range []string{"README.md", "GUIDELINES.md", "AGENTS.md", "GUIDELINE.md", "topic.md"} {
		put(t, root, name, "# Document\n")
	}
	report, err := Check(root, true)
	if err != nil || len(report.Problems) != 0 {
		t.Fatal(report, err)
	}
	data, _ := os.ReadFile(filepath.Join(root, "AGENTS.md"))
	if !strings.Contains(string(data), "[Родительский раздел](README.md)") {
		t.Fatal(string(data))
	}
}

func TestSymlinksDoNotEscapeRepository(t *testing.T) {
	root := t.TempDir()
	outside := t.TempDir()
	put(t, outside, "private.md", "# Private")
	put(t, root, "README.md", "# Root\n[escape](linked/private.md)\n")
	if err := os.Symlink(outside, filepath.Join(root, "linked")); err != nil {
		t.Fatal(err)
	}
	report, err := Check(root, true)
	if err != nil || report.Count != 1 || len(report.Problems) != 1 {
		t.Fatal(report, err)
	}
}
