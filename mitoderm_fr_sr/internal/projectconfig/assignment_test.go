package projectconfig

import (
	"encoding/json"
	"testing"
)

func TestAssignmentsAreIndependentOfRecommendation(t *testing.T) {
	entity := validEntity()
	first, err := NewAssignment(entity)
	if err != nil {
		t.Fatal(err)
	}
	second := first
	second.Version = "v10"
	if first.Version != "v2" {
		t.Fatal("assignment leaked to another placement")
	}
	entity.RecommendedVersion = "v1"
	for _, assignment := range []Assignment{first, second} {
		if err := assignment.Validate(entity, "component"); err != nil {
			t.Fatal(err)
		}
	}
	third, err := NewAssignment(entity)
	if err != nil || third.Version != "v1" {
		t.Fatalf("new assignment: %+v, %v", third, err)
	}
	entity.Kind = "page"
	if err := first.Validate(entity, "page"); err != nil {
		t.Fatal(err)
	}
}

func TestComponentAndPageJSONUseTheSameAssignmentRules(t *testing.T) {
	var block ComponentPlacement
	data := []byte(`{"key":"overview","componentId":"ProductOverview","version":"v2","label":"Overview","props":{"limit":3},"dataSource":"product","hidden":true}`)
	if err := json.Unmarshal(data, &block); err != nil {
		t.Fatal(err)
	}
	if err := block.Validate(validEntity()); err != nil {
		t.Fatal(err)
	}
	if block.Key != "overview" || block.DataSource != "product" || !block.Hidden {
		t.Fatal("placement fields lost")
	}
	var page PageAssignment
	if err := json.Unmarshal([]byte(`{"pageId":"ProductOverview","version":"v10"}`), &page); err != nil {
		t.Fatal(err)
	}
	entity := validEntity()
	entity.Kind = "page"
	if err := page.Validate(entity); err != nil {
		t.Fatal(err)
	}
	if err := page.Validate(validEntity()); err == nil {
		t.Fatal("component assigned as page")
	}
}

func TestRejectInvalidAssignments(t *testing.T) {
	for _, assignment := range []Assignment{{EntityID: "Other", Version: "v1"}, {EntityID: "ProductOverview"}, {EntityID: "ProductOverview", Version: "v3"}} {
		if err := assignment.Validate(validEntity(), "component"); err == nil {
			t.Fatal("invalid assignment accepted")
		}
	}
	for _, props := range []string{"null", "[]", "true", "invalid"} {
		block := ComponentPlacement{Key: "overview", ComponentID: "ProductOverview", Version: "v2", Props: json.RawMessage(props)}
		if err := block.Validate(validEntity()); err == nil {
			t.Fatalf("invalid props accepted: %s", props)
		}
	}
	block := ComponentPlacement{ComponentID: "ProductOverview", Version: "v2", Props: json.RawMessage(`{}`)}
	if err := block.Validate(validEntity()); err == nil {
		t.Fatal("missing placement key accepted")
	}
	invalid := validEntity()
	invalid.RecommendedVersion = "v3"
	if _, err := NewAssignment(invalid); err == nil {
		t.Fatal("broken recommendation silently accepted")
	}
}
