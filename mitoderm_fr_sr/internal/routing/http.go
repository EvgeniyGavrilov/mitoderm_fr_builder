package routing

import (
	"encoding/json"
	"io"
	"net/http"
	"os"

	"mitoderm.local/service/internal/projectconfig"
)

// Handler использует один mutex для чтения и записи внутри процесса.
// При регистрации обязательны JWT RequireEditor и проверка локального доступа.
type Handler struct {
	root string
}

func NewHandler(frontendRoot string) *Handler { return &Handler{root: frontendRoot} }
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodPatch && r.Method != http.MethodPost {
		w.Header().Set("Allow", "GET, PATCH, POST")
		http.Error(w, "Method not allowed", 405)
		return
	}
	routeMu.Lock()
	defer routeMu.Unlock()
	// Карта читается для каждой операции; некорректная конфигурация не включает fallback.
	config, err := projectconfig.Load(h.root)
	if err != nil {
		http.Error(w, "Cannot read project config", 500)
		return
	}
	root, err := os.OpenRoot(h.root)
	if err != nil {
		http.Error(w, "Cannot open frontend", 500)
		return
	}
	defer root.Close()
	state, err := read(root, config.Paths.Routes)
	if err != nil {
		http.Error(w, "Cannot read routes", 500)
		return
	}
	if r.Method == http.MethodPatch {
		var request update
		decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
		decoder.DisallowUnknownFields()
		if decoder.Decode(&request) != nil || decoder.Decode(new(any)) != io.EOF {
			http.Error(w, "Invalid request", 400)
			return
		}
		if !namePattern.MatchString(request.Label) || !pathPattern.MatchString(request.Path) {
			http.Error(w, "Invalid name or path", 400)
			return
		}
		state, err = save(root, config.Paths.Routes, state, request)
		if err != nil {
			http.Error(w, err.Error(), 409)
			return
		}
	}
	if r.Method == http.MethodPost {
		var request createRequest
		decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
		decoder.DisallowUnknownFields()
		if decoder.Decode(&request) != nil || decoder.Decode(new(any)) != io.EOF || request.ExpectedRevision == "" {
			http.Error(w, "Некорректный запрос создания маршрута", 400)
			return
		}
		result, err := createPageRoute(root, config, state, request)
		if err != nil {
			http.Error(w, err.Error(), 409)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusCreated)
		_ = json.NewEncoder(w).Encode(result)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(state)
}
