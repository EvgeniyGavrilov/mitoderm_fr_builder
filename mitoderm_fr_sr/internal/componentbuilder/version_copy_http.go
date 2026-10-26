package componentbuilder

import (
	"encoding/json"
	"io"
	"mitoderm.local/service/internal/projectconfig"
	"net/http"
)

// PrepareVersionHTTP создаёт черновую копию версии; JWT обязателен при регистрации.
func (h *Handler) PrepareVersionHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		version, err := NextVersion(h.root, r.URL.Query().Get("componentId"))
		if err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{"nextVersion": version})
		return
	}
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", "GET, POST")
		http.Error(w, "Use POST", 405)
		return
	}
	var request struct {
		ComponentID   string `json:"componentId"`
		SourceVersion string `json:"sourceVersion"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&request) != nil || decoder.Decode(new(any)) != io.EOF {
		http.Error(w, "Invalid request", 400)
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	version, err := PrepareVersion(h.root, request.ComponentID, request.SourceVersion)
	if err != nil {
		http.Error(w, err.Error(), 409)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	_ = json.NewEncoder(w).Encode(map[string]string{"componentId": request.ComponentID, "version": version, "status": "prepared"})
}

// NextPageVersionHTTP только читает счётчик; копирование запускает chip перед запросом агенту.
func (h *Handler) NextPageVersionHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		w.Header().Set("Allow", "GET")
		http.Error(w, "Use GET", 405)
		return
	}
	version, err := NextEntityVersion(h.root, projectconfig.PageKind, r.URL.Query().Get("entityId"))
	if err != nil {
		http.Error(w, err.Error(), 400)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]string{"nextVersion": version})
}
