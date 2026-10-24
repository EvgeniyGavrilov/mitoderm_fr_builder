package componentbuilder

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestValidateComponentName(t *testing.T) {
	root := t.TempDir()
	writeBuilderConfig(t, root, nil)
	if err := os.MkdirAll(filepath.Join(root, "src/app/components/ExistingFolder"), 0755); err != nil {
		t.Fatal(err)
	}
	versions := map[string]string{"Footer": "v4", "Benefits": "v1", "component_old": "v1"}
	for _, tt := range []struct {
		current, name string
		valid         bool
	}{
		{"component_old", "NewSection", true},
		{"component_old", "A1", true},
		{"Benefits", "Benefits", true},
		{"component_old", "component_old", true},
		{"component_old", "", false},
		{"component_old", " ", false},
		{"component_old", " Benefits", false},
		{"component_old", "badName", false},
		{"component_old", "New Section", false},
		{"component_old", "../Benefits", false},
		{"component_old", "New/Section", false},
		{"component_old", "New_Section", false},
		{"component_old", "Секция", false},
		{"component_old", strings.Repeat("A", 64), true},
		{"component_old", strings.Repeat("A", 65), false},
		{"component_old", "Footer", false},
		{"component_old", "ExistingFolder", false},
		{"component_old", "FOOTER", false},
		{"component_old", "EXISTINGFOLDER", false},
	} {
		t.Run(tt.current+"/"+tt.name, func(t *testing.T) {
			err := ValidateComponentName(root, tt.current, tt.name, versions)
			if (err == nil) != tt.valid {
				t.Fatalf("valid=%v, error=%v", tt.valid, err)
			}
		})
	}
}

func TestNameValidationDoesNotIgnoreFilesystemErrors(t *testing.T) {
	root := t.TempDir()
	writeBuilderConfig(t, root, nil)
	os.MkdirAll(filepath.Join(root, "src/app"), 0755)
	os.WriteFile(filepath.Join(root, "src/app/components"), []byte("not a directory"), 0644)
	if ValidateComponentName(root, "old", "NewSection", map[string]string{"old": "v1"}) == nil {
		t.Fatal("filesystem error ignored")
	}
}
