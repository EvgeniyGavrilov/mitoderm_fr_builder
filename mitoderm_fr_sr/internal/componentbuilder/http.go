package componentbuilder

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mitoderm.local/service/internal/projectconfig"
	"net/http"
	"os"
	"path/filepath"
	"sync"
)

// Handler сериализует создания внутри одного процесса. Его нужно обернуть RequireEditor.
type Handler struct {
	root string
	mu   sync.Mutex
}

func NewHandler(frontendRoot string) *Handler { return &Handler{root: frontendRoot} }

// ServeHTTP привязывает чтение ревизии и запись к одному явно указанному списку.
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h.mu.Lock()
	defer h.mu.Unlock()
	var req Request
	switch r.Method {
	case http.MethodGet:
		req.SourceFile = r.URL.Query().Get("sourceFile")
	case http.MethodPost:
		decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
		decoder.DisallowUnknownFields()
		if err := decoder.Decode(&req); err != nil {
			http.Error(w, "Некорректный запрос", 400)
			return
		}
		if decoder.Decode(new(any)) != io.EOF {
			http.Error(w, "Ожидался один JSON", 400)
			return
		}
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	config, err := projectconfig.Load(h.root)
	if err != nil {
		http.Error(w, "Cannot read project config", 500)
		return
	}
	if err := validateListPath(req.SourceFile, config); err != nil {
		http.Error(w, err.Error(), 400)
		return
	}
	list, err := readList(h.root, req.SourceFile)
	if err != nil {
		http.Error(w, err.Error(), 400)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	if r.Method == http.MethodGet {
		_ = json.NewEncoder(w).Encode(map[string]string{"revision": Revision(list)})
		return
	}

	versions, err := readList(h.root, config.Paths.LegacyVersions)
	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}
	plan, err := generateWithConfig(req, Snapshot{FrontendRoot: h.root, List: list, Versions: versions}, config)
	if err != nil {
		http.Error(w, err.Error(), 409)
		return
	}
	if err := h.apply(plan, list, versions); err != nil {
		http.Error(w, err.Error(), 500)
		return
	}
	w.WriteHeader(http.StatusCreated)
	_ = json.NewEncoder(w).Encode(map[string]string{"componentId": plan.ComponentID, "revision": Revision(plan.List)})
}

// apply публикует список последним, когда файлы компонента и default уже готовы.
// Откат покрывает ошибки записи; аварийное завершение процесса не является транзакцией.
func (h *Handler) apply(plan Plan, oldList, oldVersions []byte) (result error) {
	root, err := os.OpenRoot(h.root)
	if err != nil {
		return err
	}
	defer root.Close()
	if err := checkNoSymlinks(root, plan.componentsRoot); err != nil {
		return err
	}
	folder := plan.componentsRoot + "/" + plan.ComponentID
	if err = root.Mkdir(folder, 0755); err != nil {
		return err
	}
	defer func() {
		if result != nil {
			result = errors.Join(result, replace(root, plan.versionsPath, oldVersions), replace(root, plan.ListPath, oldList), root.RemoveAll(folder))
		}
	}()
	for path, content := range plan.Files {
		if err = root.MkdirAll(filepath.Dir(path), 0755); err != nil {
			return err
		}
		if err = root.WriteFile(path, []byte(content), 0644); err != nil {
			return err
		}
	}
	// Повторно проверяем файлы перед публикацией: не перетираем более свежий список.
	current, err := root.ReadFile(plan.ListPath)
	if err != nil {
		return err
	}
	currentVersions, err := root.ReadFile(plan.versionsPath)
	if err != nil {
		return err
	}
	if string(current) != string(oldList) || string(currentVersions) != string(oldVersions) {
		// Откат ниже должен сохранить обнаруженные внешние изменения.
		oldList, oldVersions = current, currentVersions
		return fmt.Errorf("файлы изменились во время создания, повторите запрос")
	}
	if err = replace(root, plan.versionsPath, plan.Versions); err != nil {
		return err
	}
	return replace(root, plan.ListPath, plan.List)
}

// replace использует rename, чтобы Vite не прочитал наполовину записанный JSON.
func replace(root *os.Root, path string, content []byte) error {
	temporary := path + ".builder-tmp"
	if err := root.WriteFile(temporary, content, 0644); err != nil {
		return err
	}
	defer root.Remove(temporary)
	return root.Rename(temporary, path)
}
