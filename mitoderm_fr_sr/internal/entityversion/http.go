package entityversion

import (
	"encoding/json"
	"mitoderm.local/service/internal/projectconfig"
	"net/http"
)

// RecommendHTTP сохраняет рекомендацию в паспорте, затем обновляет совместимый JSON.
// JWT и разрешение редактирования проверяет внешний middleware.
func (s *Store) RecommendHTTP(w http.ResponseWriter, r *http.Request) {
	var request struct {
		Component string `json:"component"`
		Version   string `json:"version"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&request); err != nil {
		http.Error(w, "invalid request", 400)
		return
	}
	var kind projectconfig.EntityKind
	for _, candidate := range []projectconfig.EntityKind{projectconfig.ComponentKind, projectconfig.PageKind} {
		if _, err := s.Read(candidate, request.Component); err == nil {
			if kind != "" {
				http.Error(w, "ambiguous entity id", 409)
				return
			}
			kind = candidate
		}
	}
	if kind == "" {
		http.Error(w, "entity not found", 404)
		return
	}
	if err := s.SetRecommended(kind, request.Component, request.Version); err != nil {
		http.Error(w, err.Error(), 400)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(request)
}
