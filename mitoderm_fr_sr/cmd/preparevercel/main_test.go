package main

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func TestPreparePackagesOnlyPublicFormAndKeepsSource(t *testing.T) {
	frontend, service := t.TempDir(), t.TempDir()
	config, err := os.ReadFile("../../../mitoderm_fr/src/app/config/project.json")
	if err != nil {
		t.Fatal(err)
	}
	write := func(root, name string, data []byte) {
		t.Helper()
		if err := os.MkdirAll(filepath.Dir(filepath.Join(root, name)), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(root, name), data, 0644); err != nil {
			t.Fatal(err)
		}
	}
	write(frontend, "src/app/config/project.json", config)
	write(frontend, "client/.app-prepared", []byte("mitoderm prepare-app.go\n"))
	write(frontend, "client/src/App.tsx", []byte("keep frontend"))
	for _, name := range []string{"api/mitocard.go", "internal/mitocard/handler.go", "internal/mitocard/smtp.go", "internal/mitocard/public.go", "manager/main.go", ".env"} {
		write(service, name, []byte(name))
	}
	if err := prepare(frontend, service); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"api/mitocard.go", "internal/mitocard/handler.go", "internal/mitocard/smtp.go", "internal/mitocard/public.go"} {
		targetName := strings.Replace(name, "internal/mitocard/", "mitocard/", 1)
		got, err := os.ReadFile(filepath.Join(frontend, "client", targetName))
		if err != nil || string(got) != name {
			t.Fatalf("%s: %q %v", name, got, err)
		}
	}
	for _, name := range []string{"manager/main.go", ".env"} {
		if _, err := os.Stat(filepath.Join(frontend, "client", name)); !os.IsNotExist(err) {
			t.Fatalf("packaged %s", name)
		}
	}
	data, _ := os.ReadFile(filepath.Join(frontend, "client/src/App.tsx"))
	if string(data) != "keep frontend" {
		t.Fatal("changed frontend")
	}
	data, err = os.ReadFile(filepath.Join(frontend, "client/.vercelignore"))
	if err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{".env*", ".review-local", ".cloud-local", ".agent-context", "review-cloud"} {
		if !strings.Contains("\n"+string(data), "\n"+name+"\n") {
			t.Errorf("deployment does not exclude %s", name)
		}
	}
	var deployment struct {
		Framework, OutputDirectory string
		Routes                     []map[string]any
	}
	data, _ = os.ReadFile(filepath.Join(frontend, "client/vercel.json"))
	if err := json.Unmarshal(data, &deployment); err != nil {
		t.Fatal(err)
	}
	if deployment.Framework != "vite" || deployment.OutputDirectory != "dist" || deployment.Routes[0]["dest"] != "/api/mitocard" || deployment.Routes[1]["handle"] != "filesystem" {
		t.Fatal(string(data))
	}
	if err := os.WriteFile(filepath.Join(frontend, "client/.app-prepared"), []byte("other application"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := prepare(frontend, service); err == nil {
		t.Fatal("overwrote unowned application")
	}
}

func TestPreparedHandlerBuildsFromVercelWrapperModule(t *testing.T) {
	frontend := t.TempDir()
	for name, source := range map[string]string{
		"src/app/config/project.json": "../../../mitoderm_fr/src/app/config/project.json",
	} {
		data, err := os.ReadFile(source)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.MkdirAll(filepath.Dir(filepath.Join(frontend, name)), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(frontend, name), data, 0644); err != nil {
			t.Fatal(err)
		}
	}
	client := filepath.Join(frontend, "client")
	if err := os.MkdirAll(client, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(client, ".app-prepared"), []byte("mitoderm prepare-app.go\n"), 0644); err != nil {
		t.Fatal(err)
	}
	service, err := filepath.Abs("../..")
	if err != nil {
		t.Fatal(err)
	}
	if err := prepare(frontend, service); err != nil {
		t.Fatal(err)
	}
	wrapper := t.TempDir()
	if err := os.MkdirAll(filepath.Join(wrapper, "api"), 0755); err != nil {
		t.Fatal(err)
	}
	entry, err := os.ReadFile(filepath.Join(client, "api/mitocard.go"))
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(wrapper, "api/mitocard.go"), entry, 0644); err != nil {
		t.Fatal(err)
	}
	module := "module handler\n\ngo 1.23.0\n\nrequire mitoderm.local/service v0.0.0\nreplace mitoderm.local/service => " + filepath.ToSlash(client) + "\n"
	if err := os.WriteFile(filepath.Join(wrapper, "go.mod"), []byte(module), 0644); err != nil {
		t.Fatal(err)
	}
	command := exec.Command("go", "build", "./api")
	command.Dir = wrapper
	command.Env = append(os.Environ(), "GOWORK=off", "GOTOOLCHAIN=local")
	if output, err := command.CombinedOutput(); err != nil {
		t.Fatalf("Vercel wrapper build: %v\n%s", err, output)
	}
}
