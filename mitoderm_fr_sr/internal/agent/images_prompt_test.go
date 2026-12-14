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

func TestImagePromptUsesOnlyManagedOriginal(t *testing.T) {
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
	attachment := prepared.Files[1]
	if attachment.ID != "image" || attachment.Path != filepath.Join(s.home, record.File) {
		t.Fatal(attachment)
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
	_, err = os.ReadFile(attachment.Path)
	if !os.IsNotExist(err) {
		t.Fatal("original survived deletion", err)
	}
	entries, err := os.ReadDir(prepared.Directory)
	if err != nil {
		t.Fatal(err)
	}
	for _, entry := range entries {
		if strings.HasSuffix(entry.Name(), ".png") || strings.HasSuffix(entry.Name(), ".jpg") {
			t.Fatal("duplicate image created", entry.Name())
		}
	}
	text, err := os.ReadFile(prepared.Files[0].Path)
	if err != nil || !strings.Contains(string(text), attachment.Path) || !strings.Contains(string(text), "Use spacing") || !strings.Contains(string(text), "скопируй его в ресурсы проекта") {
		t.Fatal(string(text), err)
	}
}

func TestVideoPromptUsesPathWithoutImageAttachment(t *testing.T) {
	s := New(t.TempDir(), "")
	s.home = t.TempDir()
	s.images = images.New(s.home, nil)
	s.sources = figma.NewSources(s.home, &promptFigma{}, figmaServer)
	record, err := s.images.Add(context.Background(), images.Input{Name: "Video"}, []byte("\x00\x00\x00\x18ftypmp42video"))
	if err != nil {
		t.Fatal(err)
	}
	prepared, err := s.prepareFigma(context.Background(), "Use ["+record.ID+"]")
	if err != nil {
		t.Fatal(err)
	}
	for _, file := range prepared.Files {
		if file.ID == "image" {
			t.Fatal("video sent as localImage")
		}
	}
	data, err := os.ReadFile(prepared.Files[0].Path)
	if err != nil || !strings.Contains(string(data), filepath.Join(s.home, record.File)) {
		t.Fatalf("missing video path: %s %v", data, err)
	}
}
