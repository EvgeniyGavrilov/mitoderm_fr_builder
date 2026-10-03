package auth

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// fixture создаёт локальную БД и HTTP-маршруты без сети и настоящих секретов.
func fixture(t *testing.T) (*Service, *MemoryUsers, *http.ServeMux) {
	t.Helper()
	users, err := NewMemoryUsers("editor", "test-password-123")
	if err != nil {
		t.Fatal(err)
	}
	service, err := New(users)
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	service.Register(mux)
	return service, users, mux
}

// request помогает читать сценарии тестов как последовательность HTTP-запросов.
func request(handler http.Handler, method, path, body, token string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	if token != "" {
		r.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, r)
	return w
}

func TestLoginAndPermission(t *testing.T) {
	_, users, mux := fixture(t)
	// Без JWT проверка прав отказывает.
	if w := request(mux, "GET", "/api/auth/permissions", "", ""); w.Code != 401 {
		t.Fatal(w.Code)
	}
	// Неверный пароль не выдаёт токен.
	if w := request(mux, "POST", "/api/auth/login", `{"login":"editor","password":"wrong"}`, ""); w.Code != 401 {
		t.Fatal(w.Code)
	}
	w := request(mux, "POST", "/api/auth/login", `{"login":"editor","password":"test-password-123"}`, "")
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	var result struct {
		Token string `json:"token"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if result.Token == "" {
		t.Fatal("missing JWT")
	}
	if strings.Contains(w.Body.String(), "password") {
		t.Fatal("password exposed")
	}
	if w := request(mux, "GET", "/api/auth/permissions", "", result.Token); w.Code != 200 {
		t.Fatal(w.Code)
	}
	// Отзыв права в БД действует даже с ещё действующим JWT.
	user := users.users["editor"]
	user.CanEdit = false
	users.users["editor"] = user
	if w := request(mux, "GET", "/api/auth/permissions", "", result.Token); w.Code != 403 {
		t.Fatal(w.Code)
	}
}

func TestRejectsInvalidTokensBeforeAction(t *testing.T) {
	s, _, _ := fixture(t)
	called := false
	protected := s.RequireEditor(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { called = true }))
	for _, test := range []struct {
		name    string
		method  jwt.SigningMethod
		key     []byte
		expires time.Time
	}{
		{"expired", jwt.SigningMethodHS256, s.key, time.Now().Add(-time.Minute)},
		{"wrong key", jwt.SigningMethodHS256, []byte(strings.Repeat("x", 32)), time.Now().Add(time.Hour)},
		{"wrong algorithm", jwt.SigningMethodHS384, s.key, time.Now().Add(time.Hour)},
	} {
		t.Run(test.name, func(t *testing.T) {
			claims := jwt.RegisteredClaims{Subject: "editor", Issuer: "mitoderm", Audience: jwt.ClaimStrings{"editor"}, ExpiresAt: jwt.NewNumericDate(test.expires)}
			token, err := jwt.NewWithClaims(test.method, claims).SignedString(test.key)
			if err != nil {
				t.Fatal(err)
			}
			if w := request(protected, "PATCH", "/api/component-version", "{}", token); w.Code != 401 {
				t.Fatal(w.Code)
			}
			if called {
				t.Fatal("unauthorized action executed")
			}
		})
	}
	// Повреждённый токен тоже не пропускает запрос.
	if w := request(protected, "POST", "/api/agent/connect", "{}", "not-a-token"); w.Code != 401 {
		t.Fatal(w.Code)
	}
}

func TestConfigurationAndPasswordHash(t *testing.T) {
	if _, err := NewMemoryUsers("", ""); err == nil {
		t.Fatal("empty credentials accepted")
	}
	users, err := NewMemoryUsers("editor", "test-password-123")
	if err != nil {
		t.Fatal(err)
	}
	user, _ := users.Find("editor")
	if string(user.PasswordHash) == "test-password-123" {
		t.Fatal("stored plaintext password")
	}

}

// TestLocalStartup проверяет запуск без переменных окружения и реальный вход тестового пользователя.
func TestLocalStartup(t *testing.T) {
	t.Setenv("EDITOR_LOGIN", "")
	t.Setenv("EDITOR_PASSWORD", "")
	t.Setenv("EDITOR_JWT_SECRET", "")
	users, err := NewLocalUsers()
	if err != nil {
		t.Fatal(err)
	}
	service, err := New(users)
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	service.Register(mux)
	w := request(mux, "POST", "/api/auth/login", `{"login":"editor","password":"editor-local-123"}`, "")
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	var result struct {
		Token string `json:"token"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if _, err := service.user(result.Token); err != nil {
		t.Fatal(err)
	}
	// Новый процесс получает другой ключ, поэтому старый JWT больше не подходит.
	restarted, err := New(users)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := restarted.user(result.Token); err == nil {
		t.Fatal("old token survived new signing key")
	}
}
