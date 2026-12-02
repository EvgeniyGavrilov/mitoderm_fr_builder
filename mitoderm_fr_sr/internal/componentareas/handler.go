// Package componentareas stores link layers with their owning component version.
package componentareas

import (
	"bytes"
	"encoding/json"
	"io"
	"mitoderm.local/service/internal/projectconfig"
	"net/http"
	"os"
	"path"
	"reflect"
	"regexp"
	"strings"
)

type Handler struct {
	frontend string
}

func NewHandler(frontend string) *Handler { return &Handler{frontend: frontend} }

var component = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]{0,127}$`)
var version = regexp.MustCompile(`^v[1-9][0-9]*$`)

const maxDocument = 2_000_000

func validDocument(data json.RawMessage) bool {
	var doc struct {
		SchemaVersion int             `json:"schemaVersion"`
		Enabled       json.RawMessage `json:"enabled"`
		Images        struct {
			Desktop string `json:"desktop"`
			Mobile  string `json:"mobile"`
		} `json:"images"`
		Areas []struct {
			ID      string            `json:"id"`
			Href    string            `json:"href"`
			Desktop []float64         `json:"desktop"`
			Mobile  []float64         `json:"mobile"`
			Label   map[string]string `json:"label"`
		} `json:"areas"`
	}
	if len(data) > maxDocument || json.Unmarshal(data, &doc) != nil || doc.SchemaVersion != 1 || doc.Areas == nil || len(doc.Areas) > 200 {
		return false
	}
	if doc.Enabled != nil {
		var enabled bool
		if bytes.Equal(bytes.TrimSpace(doc.Enabled), []byte("null")) || json.Unmarshal(doc.Enabled, &enabled) != nil {
			return false
		}
	}
	if len(doc.Images.Desktop) == 0 || len(doc.Images.Desktop) > 2048 || len(doc.Images.Mobile) == 0 || len(doc.Images.Mobile) > 2048 {
		return false
	}
	seen := map[string]bool{}
	for _, area := range doc.Areas {
		if len(area.ID) == 0 || len(area.ID) > 128 || seen[area.ID] || !validHref(area.Href) {
			return false
		}
		seen[area.ID] = true
		for _, bounds := range [][]float64{area.Desktop, area.Mobile} {
			if len(bounds) != 4 || bounds[0] < 0 || bounds[0] > 100 || bounds[1] < 0 || bounds[1] > 100 || bounds[2] <= 0 || bounds[2] > 100 || bounds[3] <= 0 || bounds[3] > 100 {
				return false
			}
		}
		for _, lang := range []string{"en", "ru", "he"} {
			label, ok := area.Label[lang]
			if !ok || len(label) > 2048 {
				return false
			}
		}
	}
	return true
}
func equivalent(a, b []byte) bool {
	var x, y any
	return json.Unmarshal(a, &x) == nil && json.Unmarshal(b, &y) == nil && reflect.DeepEqual(x, y)
}
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodPatch {
		w.Header().Set("Allow", "GET, PATCH")
		http.Error(w, "method not allowed", 405)
		return
	}
	var req struct {
		ComponentID string          `json:"componentId"`
		Version     string          `json:"version"`
		Document    json.RawMessage `json:"document"`
		Expected    json.RawMessage `json:"expected"`
	}
	if r.Method == http.MethodGet {
		req.ComponentID = r.URL.Query().Get("componentId")
		req.Version = r.URL.Query().Get("version")
	} else {
		d := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxDocument*2+8192))
		d.DisallowUnknownFields()
		if d.Decode(&req) != nil {
			http.Error(w, "invalid scene request", 400)
			return
		}
		var tail any
		if d.Decode(&tail) != io.EOF || len(req.Expected) == 0 || !validDocument(req.Document) {
			http.Error(w, "invalid scene document", 400)
			return
		}
	}
	if !component.MatchString(req.ComponentID) || !version.MatchString(req.Version) {
		http.Error(w, "invalid component version", 400)
		return
	}
	unlock := LockDocuments()
	defer unlock()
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
	dir := path.Join(cfg.Paths.ComponentsRoot, req.ComponentID, req.Version)
	name := path.Join(dir, "areas.json")
	current := ""
	for _, part := range strings.Split(name, "/") {
		current = path.Join(current, part)
		info, e := root.Lstat(current)
		if os.IsNotExist(e) && current == name {
			break
		}
		if e != nil || info.Mode()&os.ModeSymlink != 0 {
			http.Error(w, "scene path unavailable", 400)
			return
		}
	}
	var owner struct {
		ID string `json:"id"`
	}
	identityPath := path.Join(cfg.Paths.ComponentsRoot, req.ComponentID, cfg.EntityFiles.Identity)
	if err := checkPath(root, identityPath, false); err != nil {
		http.Error(w, "invalid areas owner", 400)
		return
	}
	identity, err := readBounded(root, identityPath, 65536)
	if err != nil || json.Unmarshal(identity, &owner) != nil || owner.ID != req.ComponentID {
		http.Error(w, "invalid scene owner", 400)
		return
	}
	stored, err := readBounded(root, name, maxDocument)
	if os.IsNotExist(err) {
		stored = []byte("null")
	} else if err != nil || len(stored) > maxDocument || !json.Valid(stored) {
		http.Error(w, "scene unavailable", 500)
		return
	}
	if r.Method == http.MethodPatch {
		if !equivalent(stored, req.Expected) {
			http.Error(w, "scene changed; reload before saving", 409)
			return
		}
		output, mergeErr := mergeDocument(stored, req.Document)
		if mergeErr != nil {
			http.Error(w, "areas unavailable", 500)
			return
		}
		if len(output) > maxDocument {
			http.Error(w, "areas exceeds 2 MB", 400)
			return
		}
		if writeDocument(root, dir, "areas.json", output) != nil {
			http.Error(w, "save failed", 500)
			return
		}
		stored = output
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(struct {
		Document json.RawMessage `json:"document"`
	}{stored})
}
