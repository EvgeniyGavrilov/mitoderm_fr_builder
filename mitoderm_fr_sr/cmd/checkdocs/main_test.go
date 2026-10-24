package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestRepositoryRootFromNestedDirectory(t *testing.T) {
	root := t.TempDir()
	for _, folder := range []string{"mitoderm_fr", "mitoderm_fr_sr/cmd/checkdocs"} {
		if err := os.MkdirAll(filepath.Join(root, folder), 0755); err != nil {
			t.Fatal(err)
		}
	}
	got, err := repositoryRoot(filepath.Join(root, "mitoderm_fr_sr/cmd/checkdocs"))
	if err != nil || got != root {
		t.Fatalf("got %s, %v", got, err)
	}
}

func TestRepositoryRootRejectsUnrelatedDirectory(t *testing.T) {
	if _, err := repositoryRoot(t.TempDir()); err == nil {
		t.Fatal("unrelated folder accepted")
	}
}
