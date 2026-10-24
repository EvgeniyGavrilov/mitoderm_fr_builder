package componentbuilder

import (
	"encoding/json"
	"errors"
	"io"
	"mitoderm.local/service/internal/projectconfig"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
)

// RenameRequest содержит только ID и имя. Путь к проекту определяет сервер.
type RenameRequest struct {
	ComponentID string `json:"componentId"`
	NewName     string `json:"newName"`
}

// RenameHTTP регистрируется только за RequireEditor и localAgentOnly.
func (h *Handler) RenameHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPatch {
		w.Header().Set("Allow", http.MethodPatch)
		http.Error(w, "Используйте PATCH", http.StatusMethodNotAllowed)
		return
	}
	// Ограничиваем размер тела и запрещаем дополнительные поля.
	var request RenameRequest
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&request); err != nil {
		http.Error(w, "Некорректный JSON", 400)
		return
	}
	if decoder.Decode(new(any)) != io.EOF {
		http.Error(w, "Ожидался один JSON-объект", 400)
		return
	}
	if !regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]{0,127}$`).MatchString(request.ComponentID) {
		http.Error(w, "Некорректный ID компонента", 400)
		return
	}
	// Сохранение прежнего ID с подчёркиванием разрешено.
	if request.NewName != request.ComponentID && !componentNamePattern.MatchString(request.NewName) {
		http.Error(w, "Используйте латинское имя с заглавной буквы, до 64 символов", 400)
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	// Только отсутствие исходной папки даёт 404; потеря внутренних файлов — ошибка сервера.
	config, err := projectconfig.Load(h.root)
	if err != nil {
		http.Error(w, "Cannot read project config", 500)
		return
	}
	if _, err := os.Lstat(filepath.Join(h.root, config.Paths.ComponentsRoot, request.ComponentID)); err != nil {
		if errors.Is(err, os.ErrNotExist) {
			http.Error(w, "Компонент не найден", 404)
		} else {
			http.Error(w, "Не удалось прочитать компонент", 500)
		}
		return
	}
	if err := RenameComponent(h.root, request.ComponentID, request.NewName); err != nil {
		if errors.Is(err, ErrNameConflict) {
			http.Error(w, err.Error(), 409)
		} else {
			http.Error(w, "Не удалось переименовать компонент", 500)
		}
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]string{"componentId": request.NewName})
}
