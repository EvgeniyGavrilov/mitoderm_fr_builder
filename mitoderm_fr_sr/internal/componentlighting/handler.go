package componentlighting

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"io"
	"math"
	"mitoderm.local/service/internal/projectconfig"
	"net/http"
	"os"
	"path"
	"regexp"
	"strings"
	"sync"
)

type Settings struct {
	Azimuth   float64 `json:"azimuth"`
	Elevation float64 `json:"elevation"`
	Distance  float64 `json:"distance"`
	TargetX   float64 `json:"targetX"`
	TargetY   float64 `json:"targetY"`
	TargetZ   float64 `json:"targetZ"`
	Intensity float64 `json:"intensity"`
	Color     string  `json:"color"`
	Beam      float64 `json:"beam"`
	Softness  float64 `json:"softness"`
}
type request struct {
	ComponentID string    `json:"componentId"`
	Version     string    `json:"version"`
	Expected    *Settings `json:"expected"`
	Settings    *Settings `json:"settings"`
}
type Handler struct {
	frontend string
	mu       sync.Mutex
}

func NewHandler(frontend string) *Handler { return &Handler{frontend: frontend} }

var component = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]{0,127}$`)
var version = regexp.MustCompile(`^v[1-9][0-9]*$`)
var color = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)

func valid(s Settings) bool {
	for _, r := range [][3]float64{{s.Azimuth, -180, 180}, {s.Elevation, 5, 85}, {s.Distance, 3, 30}, {s.TargetX, -5, 5}, {s.TargetY, -5, 5}, {s.TargetZ, -5, 5}, {s.Intensity, 0, 600}, {s.Beam, 5, 85}, {s.Softness, 0, 1}} {
		if math.IsNaN(r[0]) || math.IsInf(r[0], 0) || r[0] < r[1] || r[0] > r[2] {
			return false
		}
	}
	return color.MatchString(s.Color)
}
func decode(reader io.Reader, dst any) error {
	d := json.NewDecoder(reader)
	d.DisallowUnknownFields()
	if err := d.Decode(dst); err != nil {
		return err
	}
	var tail any
	if err := d.Decode(&tail); err != io.EOF {
		if err != nil {
			return err
		}
		return io.ErrUnexpectedEOF
	}
	return nil
}
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPatch {
		w.Header().Set("Allow", "PATCH")
		http.Error(w, "method not allowed", 405)
		return
	}
	var req request
	if decode(http.MaxBytesReader(w, r.Body, 16384), &req) != nil || !component.MatchString(req.ComponentID) || !version.MatchString(req.Version) || req.Settings == nil || req.Expected == nil || !valid(*req.Settings) || !valid(*req.Expected) {
		http.Error(w, "invalid lighting settings", 400)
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
	dir := path.Join(cfg.Paths.ComponentsRoot, req.ComponentID, req.Version)
	name := path.Join(dir, "light-settings.json")
	// Never follow symlinks, even to another component inside the workspace.
	currentPath := ""
	for _, part := range strings.Split(name, "/") {
		currentPath = path.Join(currentPath, part)
		info, e := root.Lstat(currentPath)
		if e != nil || info.Mode()&os.ModeSymlink != 0 {
			http.Error(w, "lighting config unavailable", 400)
			return
		}
	}
	identity, err := root.ReadFile(path.Join(cfg.Paths.ComponentsRoot, req.ComponentID, "identity.json"))
	var owner struct {
		ID string `json:"id"`
	}
	if err != nil || json.Unmarshal(identity, &owner) != nil || owner.ID != req.ComponentID {
		http.Error(w, "invalid component", 400)
		return
	}
	data, err := root.ReadFile(name)
	if err != nil || len(data) > 16384 {
		http.Error(w, "lighting config unavailable", 500)
		return
	}
	var stored Settings
	if decode(strings.NewReader(string(data)), &stored) != nil || !valid(stored) {
		http.Error(w, "invalid saved lighting", 500)
		return
	}
	if stored != *req.Expected {
		http.Error(w, "lighting changed; reload before saving", 409)
		return
	}
	output, err := json.MarshalIndent(req.Settings, "", "  ")
	if err != nil {
		http.Error(w, "invalid settings", 400)
		return
	}
	output = append(output, '\n')
	var nonce [12]byte
	if _, err = rand.Read(nonce[:]); err != nil {
		http.Error(w, "save failed", 500)
		return
	}
	tmp := path.Join(dir, ".light-settings-"+hex.EncodeToString(nonce[:])+".tmp")
	f, err := root.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0644)
	if err != nil {
		http.Error(w, "save failed", 500)
		return
	}
	defer root.Remove(tmp)
	_, writeErr := f.Write(output)
	syncErr := f.Sync()
	closeErr := f.Close()
	if writeErr != nil || syncErr != nil || closeErr != nil {
		http.Error(w, "save failed", 500)
		return
	}
	if root.Rename(tmp, name) != nil {
		http.Error(w, "save failed", 500)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(struct {
		Settings Settings `json:"settings"`
	}{*req.Settings})
}
