package auth

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

// Register добавляет вход и проверку права редактирования.
func (s *Service) Register(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/auth/login", s.login)
	// Проверка прав использует тот же middleware, что и сохранение изменений.
	mux.Handle("GET /api/auth/permissions", s.RequireEditor(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, map[string]bool{"canEdit": true})
	})))
}

// login проверяет пароль и возвращает токен; никогда не возвращает пароль или хеш.
func (s *Service) login(w http.ResponseWriter, r *http.Request) {
	var credentials struct {
		Login    string `json:"login"`
		Password string `json:"password"`
	}
	// Ограничиваем размер запроса перед декодированием.
	body := http.MaxBytesReader(w, r.Body, 4096)
	if err := json.NewDecoder(body).Decode(&credentials); err != nil {
		http.Error(w, "Некорректный запрос", http.StatusBadRequest)
		return
	}
	user, ok := s.users.Find(credentials.Login)
	// Одинаковый ответ не раскрывает, существует ли введённый логин.
	if !ok || len(credentials.Password) > 72 || bcrypt.CompareHashAndPassword(user.PasswordHash, []byte(credentials.Password)) != nil {
		http.Error(w, "Неверный логин или пароль", http.StatusUnauthorized)
		return
	}
	if !user.CanEdit {
		http.Error(w, "Нет права редактирования", http.StatusForbidden)
		return
	}
	token, err := s.issue(user.Login)
	if err != nil {
		http.Error(w, "Не удалось создать токен", http.StatusInternalServerError)
		return
	}
	writeJSON(w, map[string]string{"token": token})
}

// RequireEditor защищает реальные действия сервера, а не только показ кнопок.
func (s *Service) RequireEditor(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Токены и ответы проверки прав не должны кешироваться.
		w.Header().Set("Cache-Control", "no-store")
		parts := strings.Fields(r.Header.Get("Authorization"))
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
			http.Error(w, "Требуется вход", http.StatusUnauthorized)
			return
		}
		user, err := s.user(parts[1])
		if err != nil {
			http.Error(w, "Войдите снова", http.StatusUnauthorized)
			return
		}
		if !user.CanEdit {
			http.Error(w, "Нет права редактирования", http.StatusForbidden)
			return
		}
		// Только после всех проверок запускаем исходный обработчик.
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), userContextKey{}, user)))
	})
}

// writeJSON используется только для небольших ответов авторизации.
func writeJSON(w http.ResponseWriter, value any) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(value)
}

// Приватный тип ключа исключает совпадение с ключами других middleware.
type userContextKey struct{}

// CurrentUser возвращает только пользователя, которого проверил RequireEditor.
func CurrentUser(r *http.Request) (User, bool) {
	user, ok := r.Context().Value(userContextKey{}).(User)
	return user, ok
}
