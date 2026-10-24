package componentbuilder

import (
	"encoding/json"
	"io"
	"mitoderm.local/service/internal/projectconfig"
	"net/http"
	"path"
	"regexp"
)

// ActivatePlacementHTTP сохраняет Confirm конкретного блока, не меняя рекомендацию.
func (h *Handler) ActivatePlacementHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPatch {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	var request struct {
		SourceComponentID string          `json:"sourceComponentId"`
		ComponentID       string          `json:"componentId"`
		SourceVersion     string          `json:"sourceVersion"`
		Version           string          `json:"version"`
		Placement         PlacementTarget `json:"placement"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&request) != nil || decoder.Decode(new(any)) != io.EOF {
		http.Error(w, "Invalid request", 400)
		return
	}
	if !regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]{0,127}$`).MatchString(request.ComponentID) || !regexp.MustCompile(`^v[1-9][0-9]*$`).MatchString(request.Version) {
		http.Error(w, "Invalid component/version", 400)
		return
	}
	config, err := projectconfig.Load(h.root)
	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}
	// Директория должна существовать; не создаём версию через Confirm.
	if _, err = readList(h.root, path.Join(config.Paths.ComponentsRoot, request.ComponentID, request.Version, config.EntityFiles.AgentContext)); err != nil {
		http.Error(w, "Version unavailable", 400)
		return
	}
	index, readErr := readList(h.root, path.Join(config.Paths.ComponentsRoot, request.ComponentID, "index.ts"))
	facade := versionMap.FindSubmatch(index)
	if readErr != nil || len(facade) < 3 || !regexp.MustCompile(`\b`+regexp.QuoteMeta(request.Version)+`\s*:`).Match(facade[2]) {
		http.Error(w, "Version is not published", 409)
		return
	}
	if request.SourceComponentID == "" {
		request.SourceComponentID = request.ComponentID
	}
	if err = replacePlacement(h.root, request.Placement, request.SourceComponentID, request.ComponentID, request.SourceVersion, request.Version); err != nil {
		http.Error(w, err.Error(), 409)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]string{"component": request.ComponentID, "version": request.Version})
}
