package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const testApplicationTarget = "client"

func applicationFixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	write := func(name, content string) {
		t.Helper()
		file := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(file), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, []byte(content), 0644); err != nil {
			t.Fatal(err)
		}
	}
	write("src/app/config/project.json", `{"paths":{"componentsRoot":"src/app/components","clientRoot":"client"}}`)
	write("src/App.tsx", "first")
	write("package.json", `{"scripts":{"dev":"vite"}}`)
	write("src/app/components/registry.ts", "registry")
	write("src/app/components/moduleStore.ts", "module store")
	write("src/app/components/ui/BeforeAfter/index.ts", "ui")
	write("src/app/components/Managed/identity.json", `{"id":"Managed"}`)
	write("src/app/components/Managed/v1/Component.tsx", "managed")
	write("node_modules/vite/package.json", `{}`)
	write("dist/index.html", "old build")
	write(".DS_Store", "metadata")
	write(".env.production.local", "PRIVATE_VALUE=do-not-copy")
	write(".vercel/project.json", `{"projectId":"old-project"}`)
	return root
}

func TestPrepareApplicationCopiesApplicationAndSharedRuntime(t *testing.T) {
	root := applicationFixture(t)
	if err := prepareApplication(root); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"src/App.tsx", "package.json", "src/app/components/registry.ts", "src/app/components/moduleStore.ts", "src/app/components/ui/BeforeAfter/index.ts", applicationOwnershipFile} {
		if _, err := os.Stat(filepath.Join(root, testApplicationTarget, name)); err != nil {
			t.Fatal(err)
		}
	}
	for _, name := range []string{"src/app/components/Managed", "node_modules", "dist", ".DS_Store", ".env.production.local", ".vercel"} {
		if _, err := os.Stat(filepath.Join(root, testApplicationTarget, name)); !os.IsNotExist(err) {
			t.Fatalf("copied excluded path %s", name)
		}
	}
	if err := os.WriteFile(filepath.Join(root, "src/App.tsx"), []byte("second"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, testApplicationTarget, "obsolete.txt"), []byte("old"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := prepareApplication(root); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(filepath.Join(root, testApplicationTarget, "src/App.tsx"))
	if err != nil || string(data) != "second" {
		t.Fatalf("application was not refreshed: %q, %v", data, err)
	}
	if _, err := os.Stat(filepath.Join(root, testApplicationTarget, "obsolete.txt")); !os.IsNotExist(err) {
		t.Fatal("stale application file survived replacement")
	}
}

func TestPrepareApplicationUsesConfiguredClientRoot(t *testing.T) {
	root := applicationFixture(t)
	config := `{"paths":{"componentsRoot":"src/app/components","clientRoot":"deployment/client"}}`
	if err := os.WriteFile(filepath.Join(root, "src/app/config/project.json"), []byte(config), 0644); err != nil {
		t.Fatal(err)
	}
	if err := prepareApplication(root); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, "deployment/client/src/App.tsx")); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, testApplicationTarget)); !os.IsNotExist(err) {
		t.Fatal("used the default directory instead of clientRoot")
	}
}

func TestPrepareApplicationRejectsUnownedTarget(t *testing.T) {
	root := applicationFixture(t)
	if err := os.MkdirAll(filepath.Join(root, testApplicationTarget), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, testApplicationTarget, "keep.txt"), []byte("keep"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := prepareApplication(root); err == nil || !strings.Contains(err.Error(), "not owned") {
		t.Fatalf("expected ownership error, got %v", err)
	}
	data, err := os.ReadFile(filepath.Join(root, testApplicationTarget, "keep.txt"))
	if err != nil || string(data) != "keep" {
		t.Fatal("unowned target was changed")
	}
}
