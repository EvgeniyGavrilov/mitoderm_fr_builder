package agent

import (
	"bytes"
	"context"
	"image"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"mitoderm.local/service/internal/figma"
	"mitoderm.local/service/internal/images"
)

func TestImagePromptCreatesOneSnapshotAndAttachment(t *testing.T) {
	s := New(t.TempDir(), "")
	s.home = t.TempDir()
	s.images = images.New(s.home, nil)
	s.sources = figma.NewSources(s.home, &promptFigma{}, figmaServer)
	var data bytes.Buffer
	if err := png.Encode(&data, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	record, err := s.images.Add(context.Background(), images.Input{Name: "Layout", Description: "Use spacing"}, data.Bytes())
	if err != nil {
		t.Fatal(err)
	}
	prepared, err := s.prepareFigma(context.Background(), "Use ["+record.ID+"] twice ["+record.ID+"]")
	if err != nil {
		t.Fatal(err)
	}
	if len(prepared.Files) != 2 {
		t.Fatal(prepared.Files)
	}
	snapshot := prepared.Files[1]
	if snapshot.ID != "image" || filepath.Dir(snapshot.Path) != prepared.Directory {
		t.Fatal(snapshot)
	}
	if _, err = s.prepareFigma(context.Background(), "[image_foreign]"); err == nil {
		t.Fatal("unknown image accepted")
	}
	if err = s.images.Delete(record.ID); err != nil {
		t.Fatal(err)
	}
	if _, err = s.prepareFigma(context.Background(), "["+record.ID+"]"); err == nil {
		t.Fatal("deleted image accepted")
	}
	got, err := os.ReadFile(snapshot.Path)
	if err != nil || !bytes.Equal(got, data.Bytes()) {
		t.Fatal("snapshot changed", err)
	}
	text, err := os.ReadFile(prepared.Files[0].Path)
	if err != nil || !strings.Contains(string(text), snapshot.Path) || !strings.Contains(string(text), "Use spacing") {
		t.Fatal(string(text), err)
	}
}
