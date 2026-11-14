package componentscene

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestVideoStoredAlongsideComponentAndDeduplicated(t *testing.T) {
	root := fixture(t)
	h := NewHandler(root)
	data := append([]byte{0, 0, 0, 24, 'f', 't', 'y', 'p', 'i', 's', 'o', 'm'}, make([]byte, 32)...)
	var first string
	for range 2 {
		w := httptest.NewRecorder()
		h.UploadVideo(w, httptest.NewRequest("POST", "/?componentId=Example&version=v1", bytes.NewReader(data)))
		if w.Code != 200 {
			t.Fatal(w.Code, w.Body.String())
		}
		var response struct {
			Src string `json:"src"`
		}
		json.Unmarshal(w.Body.Bytes(), &response)
		if first != "" && first != response.Src {
			t.Fatal("upload not deduplicated")
		}
		first = response.Src
		saved, err := os.ReadFile(filepath.Join(root, "src/app/components/Example/v1", response.Src))
		if err != nil || !bytes.Equal(saved, data) {
			t.Fatal("media not saved", err)
		}
	}
}
func TestVideoRejectsNonMediaTraversalAndSymlinks(t *testing.T) {
	root := fixture(t)
	h := NewHandler(root)
	for _, query := range []string{"componentId=../Example&version=v1", "componentId=Example&version=v1"} {
		w := httptest.NewRecorder()
		h.UploadVideo(w, httptest.NewRequest("POST", "/?"+query, bytes.NewBufferString("<html>bad</html>")))
		if w.Code != 400 {
			t.Fatal(w.Code)
		}
	}
	outside := t.TempDir()
	media := filepath.Join(root, "src/app/components/Example/v1/media")
	if err := os.Remove(media); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, media); err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	h.UploadVideo(w, httptest.NewRequest("POST", "/?componentId=Example&version=v1", bytes.NewBufferString("\x1a\x45\xdf\xa3webm")))
	if w.Code != 400 {
		t.Fatal("symlink accepted", w.Code)
	}
	entries, _ := os.ReadDir(outside)
	if len(entries) != 0 {
		t.Fatal("wrote outside component")
	}
}
