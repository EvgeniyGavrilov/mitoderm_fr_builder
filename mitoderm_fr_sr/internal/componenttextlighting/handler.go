package componenttextlighting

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
	Intensity        float64 `json:"intensity"`
	Glow             float64 `json:"glow"`
	Diffusion        float64 `json:"diffusion"`
	Color            string  `json:"color"`
	Distortion       float64 `json:"distortion"`
	LetterCase       string  `json:"letterCase"`
	FontSize         float64 `json:"fontSize"`
	PositionX        float64 `json:"positionX"`
	PositionY        float64 `json:"positionY"`
	PositionZ        float64 `json:"positionZ"`
	ExtraLight       bool    `json:"extraLight"`
	FilamentLighting bool    `json:"filamentLighting"`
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
	for _, r := range [][3]float64{{s.Intensity, 0, 2}, {s.Glow, 0, 2}, {s.Diffusion, .008, .12}, {s.Distortion, 0, 4}, {s.FontSize, 50, 150}, {s.PositionX, -5, 5}, {s.PositionY, -3, 8}, {s.PositionZ, -6, 6}} {
		if math.IsNaN(r[0]) || math.IsInf(r[0], 0) || r[0] < r[1] || r[0] > r[2] {
			return false
		}
	}
	return color.MatchString(s.Color) && (s.LetterCase == "upper" || s.LetterCase == "lower" || s.LetterCase == "title")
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
	name := path.Join(dir, "text-light-settings.json")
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
	tmp := path.Join(dir, ".text-light-settings-"+hex.EncodeToString(nonce[:])+".tmp")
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
