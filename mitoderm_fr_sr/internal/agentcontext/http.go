package agentcontext

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"sync"
)

// Handler сериализует read/compare/write в одном экземпляре сервиса.
// JWT подключается снаружи через RequireEditor, как для остальных API редактора.
type Handler struct {
	store Store
	mu    sync.Mutex
}

func NewHandler(frontend string) *Handler { return NewHandlerWithStore(&FileStore{Frontend: frontend}) }

type problem struct {
	status  int
	message string
}

func (p problem) Error() string { return p.message }

// NewHandlerWithStore позволяет заменить файлы другой реализацией без изменения HTTP API.
func NewHandlerWithStore(store Store) *Handler { return &Handler{store: store} }

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method != http.MethodGet && r.Method != http.MethodPut {
		w.Header().Set("Allow", "GET, PUT")
		http.Error(w, "Метод не поддерживается", 405)
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	result, err := h.handle(w, r)
	if err != nil {
		status := 500
		message := "Не удалось прочитать или сохранить контекст"
		var issue problem
		if errors.As(err, &issue) {
			status = issue.status
			message = issue.message
		} else if errors.Is(err, os.ErrNotExist) {
			status = 404
			message = "Компонент или версия не найдены"
		}
		http.Error(w, message, status)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(result)
}
func (h *Handler) handle(w http.ResponseWriter, r *http.Request) (Response, error) {
	id, version := r.URL.Query().Get("componentId"), r.URL.Query().Get("version")
	if id == "" {
		id = r.URL.Query().Get("entityId")
	}
	current, err := h.store.Read(id, version)
	if err != nil {
		return Response{}, err
	}
	if r.Method == http.MethodGet {
		return current, nil
	}
	var request struct {
		ExpectedRevision string   `json:"expectedRevision"`
		Prompts          []string `json:"prompts"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 65536))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&request); err != nil {
		return Response{}, problem{400, "Некорректный JSON запроса"}
	}
	if decoder.Decode(new(any)) != io.EOF {
		return Response{}, problem{400, "Ожидался один JSON"}
	}
	if err := validatePrompts(request.Prompts); err != nil {
		return Response{}, problem{400, err.Error()}
	}
	if request.ExpectedRevision == "" {
		return Response{}, problem{400, "expectedRevision обязательна"}
	}
	if request.ExpectedRevision != current.Revision {
		return Response{}, problem{409, "Контекст изменён другим редактором; загрузите его заново"}
	}
	current.Context.Prompts = request.Prompts
	return h.store.Write(current.Context)
}
