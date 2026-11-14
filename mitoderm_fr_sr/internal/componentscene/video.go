package componentscene

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"mitoderm.local/service/internal/projectconfig"
	"net/http"
	"os"
	"path"
	"strings"
)

// UploadVideo streams media to the owning component, never into browser storage or JSON.
func (h *Handler) UploadVideo(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", "POST")
		http.Error(w, "method not allowed", 405)
		return
	}
	id, ver := r.URL.Query().Get("componentId"), r.URL.Query().Get("version")
	if !component.MatchString(id) || !version.MatchString(ver) {
		http.Error(w, "invalid component version", 400)
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	cfg, err := projectconfig.Load(h.frontend)
	if err != nil {
		http.Error(w, "invalid project config", 500)
		return
	}
	root, err := os.OpenRoot(h.frontend)
	if err != nil {
		http.Error(w, "workspace unavailable", 500)
		return
	}
	defer root.Close()
	dir := path.Join(cfg.Paths.ComponentsRoot, id, ver)
	// Reject symlinks, even those pointing elsewhere inside the workspace.
	current := ""
	for _, part := range strings.Split(dir, "/") {
		current = path.Join(current, part)
		info, e := root.Lstat(current)
		if e != nil || !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
			http.Error(w, "component unavailable", 400)
			return
		}
	}
	var owner struct {
		ID string `json:"id"`
	}
	identity, err := root.ReadFile(path.Join(cfg.Paths.ComponentsRoot, id, "identity.json"))
	if err != nil || json.Unmarshal(identity, &owner) != nil || owner.ID != id {
		http.Error(w, "invalid scene owner", 400)
		return
	}
	dir = path.Join(dir, "media")
	if err = root.Mkdir(dir, 0755); err != nil && !os.IsExist(err) {
		http.Error(w, "media directory unavailable", 500)
		return
	}
	info, err := root.Lstat(dir)
	if err != nil || !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
		http.Error(w, "invalid media directory", 400)
		return
	}
	body := http.MaxBytesReader(w, r.Body, 200*1024*1024)
	head := make([]byte, 512)
	count, err := io.ReadFull(body, head)
	if err != nil && err != io.EOF && err != io.ErrUnexpectedEOF {
		http.Error(w, "invalid media", 400)
		return
	}
	head = head[:count]
	extension := ""
	if count >= 12 && string(head[4:8]) == "ftyp" {
		extension = ".mp4"
	}
	if count >= 4 && string(head[:4]) == "\x1a\x45\xdf\xa3" {
		extension = ".webm"
	}
	if extension == "" {
		http.Error(w, "expected MP4 or WebM", 400)
		return
	}
	var nonce [12]byte
	if _, err = rand.Read(nonce[:]); err != nil {
		http.Error(w, "upload failed", 500)
		return
	}
	temp := path.Join(dir, ".upload-"+hex.EncodeToString(nonce[:])+".tmp")
	f, err := root.OpenFile(temp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
	if err != nil {
		http.Error(w, "upload failed", 500)
		return
	}
	defer root.Remove(temp)
	hash := sha256.New()
	writer := io.MultiWriter(f, hash)
	_, headErr := writer.Write(head)
	_, copyErr := io.Copy(writer, body)
	syncErr := f.Sync()
	closeErr := f.Close()
	if headErr != nil || copyErr != nil || syncErr != nil || closeErr != nil {
		http.Error(w, "upload failed or exceeds 200 MB", 400)
		return
	}
	filename := hex.EncodeToString(hash.Sum(nil)) + extension
	if err = root.Rename(temp, path.Join(dir, filename)); err != nil {
		http.Error(w, "upload failed", 500)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"src": "./media/" + filename})
}
