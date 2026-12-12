package projectconfig

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func validConfig() Config {
	return Config{SchemaVersion: 1, Paths: Paths{
		ComponentsRoot: "src/app/components", PagesRoot: "src/app/pages", Routes: "src/app/routing/routes.json",
		ComponentTemplate: "templates/component", PageTemplate: "templates/page", LegacyVersions: "src/app/versioning/component-versions.json", ClientRoot: DefaultClientRoot,
	}, EntityFiles: EntityFiles{Identity: "identity.json", Guidelines: "GUIDELINES.md", Manifest: "entity.json", VersionManifest: "version.json", Composition: "components-list.json", AgentContext: "agent-context.json", PreviewFixtures: "preview-fixtures.json"}}
}

func TestLoadProjectConfig(t *testing.T) {
	root := t.TempDir()
	path := filepath.Join(root, ConfigPath)
	if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
		t.Fatal(err)
	}
	data, _ := json.Marshal(validConfig())
	if err := os.WriteFile(path, data, 0644); err != nil {
		t.Fatal(err)
	}
	got, err := Load(root)
	if err != nil || got != validConfig() {
		t.Fatalf("got %+v, %v", got, err)
	}
	// Чтение конфигурации ничего не создаёт и не меняет на диске.
	after, _ := os.ReadFile(path)
	if string(after) != string(data) {
		t.Fatal("loader modified config")
	}
}

func TestClientRootDefault(t *testing.T) {
	config := validConfig()
	config.Paths.ClientRoot = ""
	data, _ := json.Marshal(config)
	got, err := Decode(strings.NewReader(string(data)))
	if err != nil || got.Paths.ClientRoot != DefaultClientRoot {
		t.Fatalf("default client root: %+v, %v", got.Paths.ClientRoot, err)
	}
}

func TestConfigRejectsInvalidPathsAndFormats(t *testing.T) {
	tests := []struct {
		name   string
		change func(*Config)
	}{
		{"schema", func(c *Config) { c.SchemaVersion = 2 }},
		{"missing legacy versions", func(c *Config) { c.Paths.LegacyVersions = "" }},
		{"same JSON paths", func(c *Config) { c.Paths.LegacyVersions = c.Paths.Routes }},
		{"absolute", func(c *Config) { c.Paths.ComponentsRoot = "/tmp/components" }},
		{"traversal", func(c *Config) { c.Paths.PagesRoot = "src/../pages" }},
		{"backslash", func(c *Config) { c.Paths.Routes = `src\routes.json` }},
		{"missing", func(c *Config) { c.Paths.PageTemplate = "" }},
		{"same roots", func(c *Config) { c.Paths.PagesRoot = c.Paths.ComponentsRoot }},
		{"nested roots", func(c *Config) { c.Paths.PagesRoot = c.Paths.ComponentsRoot + "/pages" }},
		{"client root traversal", func(c *Config) { c.Paths.ClientRoot = "../client" }},
		{"client root overlap", func(c *Config) { c.Paths.ClientRoot = c.Paths.ComponentsRoot + "/client" }},
		{"missing client root", func(c *Config) { c.Paths.ClientRoot = "" }},
		{"filename path", func(c *Config) { c.EntityFiles.Manifest = "nested/entity.json" }},
		{"same filenames", func(c *Config) { c.EntityFiles.VersionManifest = c.EntityFiles.Manifest }},
		{"non json", func(c *Config) { c.Paths.Routes = "src/routes.ts" }},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c := validConfig()
			tt.change(&c)
			if err := c.Validate(); err == nil {
				t.Fatal("invalid config accepted")
			}
		})
	}
	for _, data := range []string{`{}`, `null`, `[]`, `{"schemaVersion":1,"unexpected":true}`, `{} {}`} {
		if _, err := Decode(strings.NewReader(data)); err == nil {
			t.Fatalf("accepted %s", data)
		}
	}
}

func TestLoadRejectsSymlinkConfig(t *testing.T) {
	root := t.TempDir()
	outside := t.TempDir()
	if err := os.MkdirAll(filepath.Join(root, "src/app"), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, filepath.Join(root, "src/app/config")); err != nil {
		t.Fatal(err)
	}
	data, _ := json.Marshal(validConfig())
	if err := os.WriteFile(filepath.Join(outside, "project.json"), data, 0644); err != nil {
		t.Fatal(err)
	}
	if _, err := Load(root); err == nil {
		t.Fatal("symlink accepted")
	}
}

func TestRepositoryConfig(t *testing.T) {
	config, err := Load("../../../mitoderm_fr")
	if err != nil {
		t.Fatal(err)
	}
	for _, path := range []string{config.Paths.ComponentsRoot, config.Paths.PagesRoot, config.Paths.Routes, config.Paths.ComponentTemplate, config.Paths.PageTemplate, config.Paths.LegacyVersions} {
		if _, err := os.Stat(filepath.Join("../../../mitoderm_fr", path)); err != nil {
			t.Fatal(err)
		}
	}
}
