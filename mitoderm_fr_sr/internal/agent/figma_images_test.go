package agent

import (
	"encoding/base64"
	"mitoderm.local/service/internal/promptcontext"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestFigmaImagesBecomeLocalAttachments(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "figma_a.md")
	_ = os.WriteFile(file, []byte("context"), 0600)
	prepared := promptcontext.Prepared{Directory: dir, Files: []promptcontext.File{{ID: "figma_a", Path: file}}}
	raw := `{"get_screenshot":{"content":[{"type":"image","mimeType":"image/png","data":"` + base64.StdEncoding.EncodeToString([]byte("image bytes")) + `"}]}}`
	images, err := saveFigmaImages(&prepared, map[string]string{"figma_a": raw})
	if err != nil || len(images) != 1 {
		t.Fatal(images, err)
	}
	data, err := os.ReadFile(images[0])
	if err != nil || string(data) != "image bytes" {
		t.Fatal(err)
	}
	text, _ := os.ReadFile(file)
	if !strings.Contains(string(text), images[0]) {
		t.Fatal(string(text))
	}
	if _, err = saveFigmaImages(&prepared, map[string]string{"figma_a": `{"get_screenshot":{"content":[{"type":"image","mimeType":"image/png","data":"bad!"}]}}`}); err == nil {
		t.Fatal("invalid image accepted")
	}
}
