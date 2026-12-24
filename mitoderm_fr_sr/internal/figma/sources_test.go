package figma

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

type sourceProvider struct {
	fakeProvider
	reads int
}

func (p *sourceProvider) Read(context.Context, Target, Options) (string, error) {
	p.reads++
	return "MCP data", nil
}
func TestSourcesPersistAndRestoreFunctions(t *testing.T) {
	p := &sourceProvider{fakeProvider: fakeProvider{email: "one@example.com"}}
	home := t.TempDir()
	catalog := NewSources(home, p, "figma_preview")
	input := SourceInput{Name: "Desktop", Description: "Main layout", URL: "https://www.figma.com/design/abc/Test?node-id=1-2", Options: Options{Metadata: true}}
	record, err := catalog.Add(context.Background(), input)
	if err != nil {
		t.Fatal(err)
	}
	if p.reads != 1 || record.TokenEstimate==nil {
		t.Fatal("add did not cache data and estimate")
	}
	if record.ID == "" || record.Email != "one@example.com" {
		t.Fatal(record)
	}
	restored := NewSources(home, p, "figma_preview")
	list, err := restored.List()
	if err != nil || len(list) != 1 {
		t.Fatal(list, err)
	}
	data, err := restored.Resolve(context.Background(), record.ID)
	if err != nil || data != "MCP data" || p.reads != 1 {
		t.Fatal(data, err)
	}
	p.email = "other@example.com"
	if _, err = restored.Resolve(context.Background(), record.ID); err == nil {
		t.Fatal("wrong account used")
	}
	p.email = "one@example.com"
	p.errorCheck = errors.New("denied")
	if _, err = catalog.Add(context.Background(), input); err == nil {
		t.Fatal("denied source saved")
	}
	list, _ = catalog.List()
	if len(list) != 1 {
		t.Fatal(list)
	}
	other := NewSources(t.TempDir(), p, "figma_preview")
	if _, err = other.Resolve(context.Background(), record.ID); err == nil {
		t.Fatal("foreign source resolved")
	}
	entries, _ := os.ReadDir(home)
	if len(entries) != 2 {
		t.Fatal(entries)
	}
}
func TestSourcesValidateBeforeAccess(t *testing.T) {
	p := &sourceProvider{}
	catalog := NewSources(t.TempDir(), p, "figma_preview")
	for _, input := range []SourceInput{{}, {Name: "a", Description: "b", URL: "https://evil.test", Options: Options{Metadata: true}}, {Name: "a", Description: "b", URL: "https://figma.com/design/abc/Test"}} {
		if _, err := catalog.Add(context.Background(), input); err == nil {
			t.Fatal(input)
		}
	}
}
func TestSourcesHTTP(t *testing.T) {
	p := &sourceProvider{fakeProvider: fakeProvider{email: "one@example.com"}}
	mux := http.NewServeMux()
	NewSources(t.TempDir(), p, "figma_preview").Register(mux)
	for _, body := range []string{`{"name":"a","description":"b","url":"https://figma.com/design/abc/Test?node-id=1-2","options":{"metadata":true},"email":"forged@example.com"}`, `{"name":"a"}`} {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/agent/figma/sources", strings.NewReader(body)))
		if w.Code != 400 {
			t.Fatal(w.Code, w.Body)
		}
	}
}

func TestSourcesUpdateDeletePersistAndInvalidateFunction(t *testing.T) {
	ctx := context.Background()
	p := &sourceProvider{fakeProvider: fakeProvider{email: "one@example.com"}}
	home := t.TempDir()
	s := NewSources(home, p, "figma_preview")
	input := SourceInput{Name: "Before", Description: "Main", URL: "https://figma.com/design/abc/Test?node-id=1-2", Options: Options{Metadata: true}}
	first, err := s.Add(ctx, input)
	if err != nil {
		t.Fatal(err)
	}
	other, err := s.Add(ctx, input)
	if err != nil {
		t.Fatal(err)
	}
	input.Name = "After"
	updated, err := s.Update(ctx, first.ID, input)
	if err != nil || updated.ID != first.ID || updated.Name != "After" {
		t.Fatal(updated, err)
	}
	p.email = "foreign@example.com"
	if _, err = s.Update(ctx, first.ID, input); err == nil {
		t.Fatal("changed owner")
	}
	p.email = "one@example.com"
	if err = s.Delete(first.ID); err != nil {
		t.Fatal(err)
	}
	if _, err = s.Resolve(ctx, first.ID); err == nil {
		t.Fatal("deleted closure still executable")
	}
	restored := NewSources(home, p, "figma_preview")
	list, err := restored.List()
	if err != nil || len(list) != 1 || list[0].ID != other.ID {
		t.Fatal(list, err)
	}
	if _, err = restored.Update(ctx, first.ID, input); err == nil {
		t.Fatal("deleted record recreated")
	}
	if err = restored.Delete("../foreign"); err == nil {
		t.Fatal("unknown deletion accepted")
	}
}

func TestSourceMutationHTTP(t *testing.T) {
	p := &sourceProvider{fakeProvider: fakeProvider{email: "one@example.com"}}
	s := NewSources(t.TempDir(), p, "figma_preview")
	record, err := s.Add(context.Background(), SourceInput{Name: "Old", Description: "Main", URL: "https://figma.com/design/abc/Test?node-id=1-2", Options: Options{Metadata: true}})
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	s.Register(mux)
	for _, tc := range []struct {
		path, body string
		code       int
	}{
		{"update", `{"id":"` + record.ID + `","name":"New","description":"Changed","url":"https://figma.com/design/abc/Test?node-id=1-2","options":{"metadata":true}}`, 200},
		{"update", `{"id":"` + record.ID + `","name":"No","email":"forged@example.com"}`, 400},
		{"delete", `{"id":"../other"}`, 400},
		{"delete", `{"id":"` + record.ID + `"}`, 200},
		{"delete", `{"id":"` + record.ID + `"}`, 400},
	} {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/agent/figma/sources/"+tc.path, strings.NewReader(tc.body)))
		if w.Code != tc.code {
			t.Fatalf("%s: %d %s", tc.path, w.Code, w.Body.String())
		}
	}
	list, err := s.List()
	if err != nil || len(list) != 0 {
		t.Fatal(list, err)
	}
}
