package projectconfig

import "testing"

func validEntity() Entity {
	return Entity{SchemaVersion: 1, ID: "ProductOverview", Kind: "component", Name: "Product overview", RecommendedVersion: "v2", NextVersionNumber: 11, Versions: []string{"v1", "v2", "v10"}}
}

func TestEntityContract(t *testing.T) {
	entity := validEntity()
	if err := entity.Validate(); err != nil {
		t.Fatal(err)
	}
	entity.Kind = "page"
	if err := entity.Validate(); err != nil {
		t.Fatal(err)
	}
}

func TestEntityRejectsBrokenVersionReferences(t *testing.T) {
	tests := []struct {
		name   string
		change func(*Entity)
	}{
		{"schema", func(e *Entity) { e.SchemaVersion = 2 }},
		{"id", func(e *Entity) { e.ID = "../Other" }},
		{"kind", func(e *Entity) { e.Kind = "layout" }},
		{"empty name", func(e *Entity) { e.Name = " " }},
		{"missing recommended", func(e *Entity) { e.RecommendedVersion = "v3" }},
		{"empty versions", func(e *Entity) { e.Versions = nil }},
		{"duplicate versions", func(e *Entity) { e.Versions = append(e.Versions, "v2") }},
		{"non canonical version", func(e *Entity) { e.Versions = append(e.Versions, "v01") }},
		{"version overflow", func(e *Entity) { e.Versions = append(e.Versions, "v999999999999999999999999999999") }},
		{"reused version number", func(e *Entity) { e.NextVersionNumber = 10 }},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			e := validEntity()
			tt.change(&e)
			if err := e.Validate(); err == nil {
				t.Fatal("invalid entity accepted")
			}
		})
	}
}
