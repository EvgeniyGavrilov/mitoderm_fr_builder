package contextworkspace

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"strings"
)

// Handler exposes the service-token protected internal API and a public health check.
type Handler struct {
	catalog *Catalog
	token   string
	mux     *http.ServeMux
}

// NewHandler constructs the independent internal HTTP service.
func NewHandler(catalog *Catalog, token string) (*Handler, error) {
	if catalog == nil || len(token) < 24 {
		return nil, fmt.Errorf("catalog and a service token of at least 24 characters are required")
	}
	handler := &Handler{catalog: catalog, token: token, mux: http.NewServeMux()}
	handler.mux.Handle("GET /healthz", http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, 200, map[string]string{"status": "ok"})
	}))
	handler.mux.Handle("GET /v1/tree", handler.authenticate(http.HandlerFunc(handler.tree)))
	handler.mux.Handle("GET /v1/nodes/{id}/children", handler.authenticate(http.HandlerFunc(handler.children)))
	handler.mux.Handle("GET /v1/documents/{id}", handler.authenticate(http.HandlerFunc(handler.document)))
	return handler, nil
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	h.mux.ServeHTTP(w, r)
}

func (h *Handler) authenticate(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		parts := strings.Fields(r.Header.Get("Authorization"))
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") || subtle.ConstantTimeCompare([]byte(parts[1]), []byte(h.token)) != 1 {
			writeProblem(w, 401, "unauthorized", "Требуется внутренняя авторизация сервиса")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (h *Handler) tree(w http.ResponseWriter, r *http.Request) {
	allowed := map[string]bool{"kind": true, "id": true, "version": true, "sourceFile": true, "blockKey": true}
	for name := range r.URL.Query() {
		if !allowed[name] {
			writeProblem(w, 400, "invalid_request", ErrInvalid.Error())
			return
		}
	}
	query := r.URL.Query()
	result, err := h.catalog.Tree(Selection{Kind: query.Get("kind"), ID: query.Get("id"), Version: query.Get("version"), SourceFile: query.Get("sourceFile"), BlockKey: query.Get("blockKey")})
	writeResult(w, result, err)
}

func (h *Handler) children(w http.ResponseWriter, r *http.Request) {
	result, err := h.catalog.Children(r.PathValue("id"))
	writeResult(w, result, err)
}

func (h *Handler) document(w http.ResponseWriter, r *http.Request) {
	result, err := h.catalog.Document(r.PathValue("id"))
	writeResult(w, result, err)
}

func writeResult(w http.ResponseWriter, value any, err error) {
	if err != nil {
		status, code, message := 500, "internal_error", "Не удалось прочитать контекст"
		switch {
		case errors.Is(err, ErrInvalid):
			status, code, message = 400, "invalid_request", ErrInvalid.Error()
		case errors.Is(err, ErrForbidden):
			status, code, message = 403, "forbidden", ErrForbidden.Error()
		case errors.Is(err, ErrNotFound), errors.Is(err, os.ErrNotExist):
			status, code, message = 404, "not_found", ErrNotFound.Error()
		case errors.Is(err, ErrTooLarge):
			status, code, message = 413, "too_large", ErrTooLarge.Error()
		case errors.Is(err, ErrInvalidText):
			status, code, message = 422, "invalid_text", ErrInvalidText.Error()
		}
		writeProblem(w, status, code, message)
		return
	}
	writeJSON(w, 200, value)
}

func writeProblem(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, ErrorResponse{Error: ErrorBody{Code: code, Message: message}})
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
