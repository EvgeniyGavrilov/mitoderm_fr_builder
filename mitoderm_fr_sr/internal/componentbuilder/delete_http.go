package componentbuilder

import (
	"encoding/json"
	"io"
	"net/http"
	"regexp"
)

// DeleteHTTP подключается только через JWT middleware.
func (h *Handler) DeleteHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != "DELETE" {
		w.Header().Set("Allow", "DELETE")
		http.Error(w, "Используйте DELETE", 405)
		return
	}
	var request struct {
		ComponentID string `json:"componentId"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&request) != nil || decoder.Decode(new(any)) != io.EOF || !regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]{0,127}$`).MatchString(request.ComponentID) {
		http.Error(w, "Некорректный запрос", 400)
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if err := DeleteComponent(h.root, request.ComponentID); err != nil {
		http.Error(w, err.Error(), 409)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]string{"deletedComponentId": request.ComponentID})
}
