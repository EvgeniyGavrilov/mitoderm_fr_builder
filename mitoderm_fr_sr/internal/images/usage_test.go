package images

import (
	"bytes"
	"context"
	"image"
	"image/png"
	"testing"
)

func TestImageEstimateIsCachedAndMetadataRenamePreservesVisionCount(t *testing.T) {
	var data bytes.Buffer
	if err := png.Encode(&data, image.NewRGBA(image.Rect(0, 0, 1024, 1024))); err != nil {
		t.Fatal(err)
	}
	home := t.TempDir()
	s := New(home, nil)
	record, err := s.Add(context.Background(), Input{Name: "Image"}, data.Bytes())
	if err != nil {
		t.Fatal(err)
	}
	if record.TokenEstimate == nil || record.TokenEstimate.ImageTokens != 1229 {
		t.Fatal(record)
	}
	restored := New(home, nil)
	records, err := restored.List()
	if err != nil {
		t.Fatal(err)
	}
	if !records[0].TokenEstimate.CalculatedAt.Equal(record.TokenEstimate.CalculatedAt) {
		t.Fatal("estimate recalculated on list")
	}
	renamed, err := restored.Rename(record.ID, "Much longer image title")
	if err != nil {
		t.Fatal(err)
	}
	if renamed.TokenEstimate.ImageTokens != record.TokenEstimate.ImageTokens || renamed.TokenEstimate.TextTokens <= record.TokenEstimate.TextTokens {
		t.Fatal("rename lost media estimate")
	}
}
