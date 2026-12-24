package figma

import (
	"context"
	"testing"
)

func TestSourceSnapshotReusedAcrossRestartAndRefreshedOnSave(t *testing.T) {
	p := &sourceProvider{fakeProvider: fakeProvider{email: "one@example.com"}}
	home := t.TempDir()
	s := NewSources(home, p, "figma_preview")
	ctx := context.Background()
	input := SourceInput{Name: "Card", Description: "Design", URL: "https://figma.com/design/abc/Test?node-id=1-2", Options: Options{Metadata: true}}
	record, err := s.Add(ctx, input)
	if err != nil {
		t.Fatal(err)
	}
	if record.TokenEstimate == nil || record.TokenEstimate.Tokens == 0 || record.TokenEstimate.PreparationTokens != 0 {
		t.Fatal(record)
	}
	restored := NewSources(home, p, "figma_preview")
	for i := 0; i < 2; i++ {
		if _, err = restored.Resolve(ctx, record.ID); err != nil {
			t.Fatal(err)
		}
	}
	if p.reads != 1 {
		t.Fatal("cached context requested again", p.reads)
	}
	list, err := restored.List()
	if err != nil || !list[0].TokenEstimate.CalculatedAt.Equal(record.TokenEstimate.CalculatedAt) {
		t.Fatal("estimate not cached", err)
	}
	updated, err := restored.Update(ctx, record.ID, input)
	if err != nil {
		t.Fatal(err)
	}
	if p.reads != 2 || updated.TokenEstimate == nil {
		t.Fatal("explicit save did not refresh")
	}
	p.errorCheck = nil
	p.email = "different@example.com"
	if _, err = restored.Resolve(ctx, record.ID); err == nil {
		t.Fatal("cache bypassed account check")
	}
}
