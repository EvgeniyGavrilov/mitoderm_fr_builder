package figmatransfer

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"strings"
)

// ErrorResponse is the stable error envelope returned by the internal API.
type ErrorResponse struct {
	Error ErrorBody `json:"error"`
}

// ErrorBody contains a machine-readable code and a safe local message.
type ErrorBody struct {
	Code      string `json:"code"`
	Message   string `json:"message"`
	Retryable bool   `json:"retryable"`
}

// Handler exposes health and the authenticated internal API boundary.
type Handler struct {
	service *Service
	token   string
	mux     *http.ServeMux
}

// NewHandler constructs a handler without global HTTP state.
func NewHandler(service *Service, token string) (*Handler, error) {
	if service == nil || len(token) < 24 {
		return nil, &ConfigError{"service and a token of at least 24 characters are required"}
	}
	handler := &Handler{service: service, token: token, mux: http.NewServeMux()}
	handler.mux.HandleFunc("GET /healthz", handler.health)
	api := http.NewServeMux()
	api.HandleFunc("POST /v1/imports", handler.importFiles)
	api.HandleFunc("GET /v1/imports/{importId}", handler.readImport)
	api.HandleFunc("GET /v1/imports/{importId}/tree", handler.readImport)
	api.HandleFunc("GET /v1/imports/{importId}/nodes/{nodeId}/source", handler.readSource)
	api.HandleFunc("POST /v1/imports/{importId}/previews", handler.createPreview)
	api.HandleFunc("POST /v1/projects", handler.registerProject)
	api.HandleFunc("GET /v1/projects", handler.listProjects)
	api.HandleFunc("GET /v1/projects/{projectId}", handler.readProject)
	api.HandleFunc("POST /v1/captures", handler.createCapture)
	api.HandleFunc("GET /v1/snapshots/{snapshotId}", handler.readSnapshot)
	handler.mux.Handle("/v1/", handler.authenticate(api))
	return handler, nil
}

func (h *Handler) importFiles(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, MaxExpandedBytes+(16<<20))
	reader, err := r.MultipartReader()
	if err != nil {
		h.problem(w, invalid("Ожидалась загрузка ZIP или папки (multipart/form-data)"))
		return
	}
	catalog, err := h.service.ImportMultipart(r.Context(), reader)
	if err != nil {
		h.problem(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, catalog)
}

func (h *Handler) readImport(w http.ResponseWriter, r *http.Request) {
	catalog, err := h.service.ReadImport(r.PathValue("importId"))
	if err != nil {
		h.problem(w, err)
		return
	}
	writeJSON(w, http.StatusOK, catalog)
}

func (h *Handler) readSource(w http.ResponseWriter, r *http.Request) {
	source, err := h.service.ReadSource(r.PathValue("importId"), r.PathValue("nodeId"))
	if err != nil {
		h.problem(w, err)
		return
	}
	writeJSON(w, http.StatusOK, source)
}

func (h *Handler) problem(w http.ResponseWriter, err error) {
	status := http.StatusInternalServerError
	body := ErrorBody{Code: "import_failed", Message: "Не удалось обработать импорт", Retryable: true}
	var problem *importError
	var tooLarge *http.MaxBytesError
	switch {
	case errors.As(err, &problem):
		status, body = problem.status, ErrorBody{Code: problem.code, Message: problem.message, Retryable: problem.status == 429 || problem.status >= 500}
	case errors.As(err, &tooLarge):
		status, body = 413, ErrorBody{Code: "import_limit", Message: "Превышен лимит загрузки"}
	case errors.Is(err, os.ErrNotExist):
		status, body = 404, ErrorBody{Code: "not_found", Message: "Импорт или файл не найден"}
	case errors.Is(err, io.ErrUnexpectedEOF):
		status, body = 400, ErrorBody{Code: "invalid_import", Message: "Загрузка оборвалась", Retryable: true}
	}
	writeJSON(w, status, ErrorResponse{Error: body})
}

// ConfigError reports invalid service configuration.
type ConfigError struct {
	message string
}

// Error returns the safe configuration message.
func (e *ConfigError) Error() string { return e.message }

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	h.mux.ServeHTTP(w, r)
}

func (h *Handler) health(w http.ResponseWriter, _ *http.Request) {
	if err := h.service.Health(); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, ErrorResponse{Error: ErrorBody{Code: "unavailable", Message: "Хранилище сервиса недоступно"}})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) authenticate(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		parts := strings.Fields(r.Header.Get("Authorization"))
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") || subtle.ConstantTimeCompare([]byte(parts[1]), []byte(h.token)) != 1 {
			writeJSON(w, http.StatusUnauthorized, ErrorResponse{Error: ErrorBody{Code: "unauthorized", Message: "Требуется внутренняя авторизация сервиса"}})
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
