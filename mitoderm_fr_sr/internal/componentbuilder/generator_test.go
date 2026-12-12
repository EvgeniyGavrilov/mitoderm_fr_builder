package componentbuilder

import (
	"encoding/json"
	"strings"
	"testing"
)

func pointer(s string) *string { return &s }

func TestGenerate(t *testing.T) {
	snapshot := Snapshot{FrontendRoot: "../../../mitoderm_fr",
		List:     []byte(`[{"key":"trust","componentId":"Trust","props":{"count":3}},{"key":"cta","componentId":"CTA"}]`),
		Versions: []byte(`{"Trust":"v1","CTA":"v2"}`),
	}
	request := Request{
		SourceFile: listPath, ExpectedRevision: Revision(snapshot.List),
		Label:     "Преимущества",
		Placement: Placement{AfterKey: pointer("trust"), BeforeKey: pointer("cta")},
	}
	plan, err := Generate(request, snapshot)
	if err != nil {
		t.Fatal(err)
	}
	var blocks []struct {
		Key   string
		Props map[string]int
	}
	if err := json.Unmarshal(plan.List, &blocks); err != nil {
		t.Fatal(err)
	}
	if len(blocks) != 3 || blocks[1].Key != plan.ComponentID || blocks[0].Props["count"] != 3 {
		t.Fatalf("wrong insertion or lost props: %s", plan.List)
	}
	if !strings.Contains(string(plan.Versions), `"`+plan.ComponentID+`": "v1"`) || !strings.Contains(string(plan.Versions), `"CTA": "v2"`) {
		t.Fatal(string(plan.Versions))
	}
	var context struct {
		ComponentID   string
		Version       string
		ComponentPath string
		Prompts       []string
	}
	if err := json.Unmarshal([]byte(plan.Files["src/app/components/"+plan.ComponentID+"/v1/agent-context.json"]), &context); err != nil || context.ComponentID != plan.ComponentID || context.Version != "v1" || context.ComponentPath != plan.ComponentID+"/v1" || context.Prompts == nil {
		t.Fatal("invalid copied context", context, err)
	}
	if len(plan.Files) != 12 || !strings.Contains(plan.Files["src/app/components/"+plan.ComponentID+"/index.ts"], "createVersionedComponent") {
		t.Fatal("missing scaffold")
	}
	for _, name := range []string{"index.template.ts", "prepare.go"} {
		if _, exists := plan.Files["src/app/components/"+plan.ComponentID+"/"+name]; !exists {
			t.Fatalf("missing facade generator file: %s", name)
		}
	}
	for _, name := range []string{"Component.tsx", "Component.css", "Component.dict.ts", "Component.test.tsx", "useVersion.ts"} {
		if _, exists := plan.Files["src/app/components/"+plan.ComponentID+"/v1/"+name]; !exists {
			t.Fatalf("missing neutral template file: %s", name)
		}
	}
	if !strings.Contains(plan.Files["src/app/components/"+plan.ComponentID+"/index.ts"], `import * as V1 from "./v1/useVersion";`) {
		t.Fatal("development facade was not generated from the version module")
	}
	// Вторая вставка того же шаблона получает новый ID, не изменяя первую.
	request.ExpectedRevision = Revision(plan.List)
	request.Placement.AfterKey = pointer(plan.ComponentID)
	second, err := Generate(request, Snapshot{FrontendRoot: "../../../mitoderm_fr", List: plan.List, Versions: plan.Versions})
	if err != nil {
		t.Fatal(err)
	}
	if second.ComponentID == plan.ComponentID {
		t.Fatal("shared identity")
	}
	if second.Files["src/app/components/"+second.ComponentID+"/index.ts"] != plan.Files["src/app/components/"+plan.ComponentID+"/index.ts"] {
		t.Fatal("template was rewritten")
	}
	if second.Files["src/app/components/"+second.ComponentID+"/identity.json"] == plan.Files["src/app/components/"+plan.ComponentID+"/identity.json"] {
		t.Fatal("shared metadata")
	}

}

func TestBoundaries(t *testing.T) {
	for _, test := range []struct {
		name, list string
		placement  Placement
		wantErr    bool
	}{
		{"empty", "[]", Placement{}, false},
		{"start", `[{"key":"a"}]`, Placement{BeforeKey: pointer("a")}, false},
		{"end", `[{"key":"a"}]`, Placement{AfterKey: pointer("a")}, false},
		{"missing", `[{"key":"a"}]`, Placement{AfterKey: pointer("x")}, true},
		{"not-end", `[{"key":"a"},{"key":"b"}]`, Placement{AfterKey: pointer("a")}, true},
		{"not-adjacent", `[{"key":"a"},{"key":"b"},{"key":"c"}]`, Placement{AfterKey: pointer("a"), BeforeKey: pointer("c")}, true},
		{"duplicate", `[{"key":"a"},{"key":"a"}]`, Placement{}, true},
		{"missing-key", `[{}]`, Placement{}, true},
	} {
		t.Run(test.name, func(t *testing.T) {
			list := []byte(test.list)
			_, err := Generate(Request{SourceFile: listPath, ExpectedRevision: Revision(list), Label: "New", Placement: test.placement}, Snapshot{FrontendRoot: "../../../mitoderm_fr", List: list, Versions: []byte("{}")})
			if (err != nil) != test.wantErr {
				t.Fatalf("unexpected result: %v", err)
			}
		})
	}
}

func TestRejectInvalidRequest(t *testing.T) {
	for _, mutate := range []func(*Request){
		func(r *Request) { r.SourceFile = "../Other" },
		func(r *Request) { r.ExpectedRevision = "stale" },
		func(r *Request) { r.Label = " " },
	} {
		r := Request{SourceFile: listPath, ExpectedRevision: Revision([]byte("[]")), Label: "Section"}
		mutate(&r)
		if _, err := Generate(r, Snapshot{FrontendRoot: "../../../mitoderm_fr", List: []byte("[]"), Versions: []byte("{}")}); err == nil {
			t.Fatal("invalid request accepted")
		}
	}
}

// Отсутствие шаблона должно остановить подготовку, а не вернуть неполный компонент.
func TestMissingTemplate(t *testing.T) {
	_, err := copyTemplate(t.TempDir(), "component_test")
	if err == nil {
		t.Fatal("missing template accepted")
	}
}
