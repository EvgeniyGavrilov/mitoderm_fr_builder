package projectconfig

import "testing"

func TestVersionManifest(t *testing.T) {
	entity := validEntity()
	for _, entry := range []string{"Component.tsx", "Page.tsx", "Footer.tsx"} {
		manifest := Version{SchemaVersion: 1, Version: "v2", Entry: entry, Composition: "Page/components-list.json"}
		if err := manifest.Validate(entity); err != nil {
			t.Fatal(err)
		}
	}
	if err := (Version{SchemaVersion: 1, Version: "v1", Entry: "Component.tsx"}).Validate(entity); err != nil {
		t.Fatal(err)
	}
}

func TestVersionRejectsInvalidManifest(t *testing.T) {
	tests := []struct {
		name   string
		change func(*Version)
	}{
		{"schema", func(v *Version) { v.SchemaVersion = 2 }},
		{"unpublished version", func(v *Version) { v.Version = "v3" }},
		{"empty entry", func(v *Version) { v.Entry = "" }},
		{"entry traversal", func(v *Version) { v.Entry = "../v1/Component.tsx" }},
		{"absolute entry", func(v *Version) { v.Entry = "/Component.tsx" }},
		{"wrong extension", func(v *Version) { v.Entry = "Component.js" }},
		{"composition traversal", func(v *Version) { v.Composition = "../components-list.json" }},
		{"composition not json", func(v *Version) { v.Composition = "Page/list.ts" }},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			v := Version{SchemaVersion: 1, Version: "v2", Entry: "Component.tsx"}
			tt.change(&v)
			if err := v.Validate(validEntity()); err == nil {
				t.Fatal("invalid version accepted")
			}
		})
	}
}
