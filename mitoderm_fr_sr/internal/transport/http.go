// Package transport содержит вспомогательные HTTP-обработчики.
// HandlePing пока не зарегистрирован в маршрутизаторе manager.
package transport

import (
	"encoding/json"
	"net/http"
)

// Response — JSON-ответ простого диагностического обработчика.
type Response struct {
	// Message содержит текст, возвращаемый клиенту.
	Message string `json:"message"`
}

// HandlePing возвращает приветствие в JSON; он не подключается к Codex.
func HandlePing(w http.ResponseWriter, r *http.Request) {
	// Заголовок объявляет формат тела ответа.
	w.Header().Set("Content-Type", "application/json")

	// Создаём данные ответа в памяти.
	response := Response{
		Message: "Hello from Go",
	}

	// Сериализуем данные прямо в HTTP-ответ. Ошибка записи передаётся как 500.
	if err := json.NewEncoder(w).Encode(response); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
	}
}
