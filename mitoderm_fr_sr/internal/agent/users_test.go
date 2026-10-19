package agent

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"golang.org/x/crypto/bcrypt"
	"mitoderm.local/service/internal/auth"
)

// storeForTest имитирует две записи БД; frontend не задаёт email пользователя.
type storeForTest map[string]auth.User

func (s storeForTest) Find(login string) (auth.User, bool) { u, ok := s[login]; return u, ok }

func TestUserAccountsIsolation(t *testing.T) {
	t.Setenv("MITODERM_TEST_CODEX", "1")
	// Старое окружение не должно влиять на персональную авторизацию.
	t.Setenv("CODEX_HOME", "/must-not-be-used")
	t.Setenv("OPENAI_API_KEY", "must-not-be-used")
	binary, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	script := filepath.Join(t.TempDir(), "codex")
	if err := os.WriteFile(script, []byte("#!/bin/sh\nexec '"+strings.ReplaceAll(binary, "'", "'\\''")+"' -test.run=^TestFakeCodexProcess$ \"$@\"\n"), 0700); err != nil {
		t.Fatal(err)
	}
	hash, err := bcrypt.GenerateFromPassword([]byte("test-password-123"), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	store := storeForTest{
		"one": {Login: "one", Email: "one@example.com", PasswordHash: hash, CanEdit: true},
		"two": {Login: "two", Email: "two@example.com", PasswordHash: hash, CanEdit: true},
	}
	authorization, err := auth.New(store)
	if err != nil {
		t.Fatal(err)
	}
	users := NewUsers(t.TempDir(), script, t.TempDir())
	defer users.Close()
	mux := http.NewServeMux()
	authorization.Register(mux)
	mux.Handle("/api/agent/", authorization.RequireEditor(users))
	request := func(method, path, token, body string) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
		}
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, r)
		return w
	}
	login := func(name string) string {
		t.Helper()
		w := request("POST", "/api/auth/login", "", `{"login":"`+name+`","password":"test-password-123"}`)
		var data struct {
			Token string `json:"token"`
		}
		if err := json.Unmarshal(w.Body.Bytes(), &data); err != nil || data.Token == "" {
			t.Fatal(w.Body.String(), err)
		}
		return data.Token
	}
	one, two := login("one"), login("two")
	if w := request("POST", "/api/agent/login", "", "{}"); w.Code != 401 {
		t.Fatal(w.Code)
	}
	if w := request("POST", "/api/agent/connect", one, "{}"); w.Code != 409 {
		t.Fatal(w.Code, w.Body.String())
	}
	for _, token := range []string{one, two} {
		if w := request("POST", "/api/agent/login", token, "{}"); w.Code != 200 {
			t.Fatal(w.Code, w.Body.String())
		}
		if w := request("GET", "/api/agent/state", token, ""); w.Code != 200 || !strings.Contains(w.Body.String(), `"connected":true`) {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	// Новые операции Figma также требуют JWT редактора.
	for _, path := range []string{"session", "session/login", "session/check", "sources"} {
		if w := request("POST", "/api/agent/figma/"+path, "", "{}"); w.Code != 401 {
			t.Fatal(path, w.Code)
		}
	}
	if w := request("GET", "/api/agent/figma/session", "", ""); w.Code != 401 {
		t.Fatal(w.Code)
	}
	if w := request("POST", "/api/agent/figma/session/login", one, "{}"); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	if w := request("GET", "/api/agent/figma/session", one, ""); !strings.Contains(w.Body.String(), "figma@example.com") {
		t.Fatal(w.Code, w.Body)
	}
	if w := request("GET", "/api/agent/figma/session", two, ""); strings.Contains(w.Body.String(), "figma@example.com") {
		t.Fatal("shared Figma credentials", w.Body)
	}
	e1, _ := users.entry(store["one"])
	e2, _ := users.entry(store["two"])
	if e1.service == e2.service || e1.service.home == e2.service.home {
		t.Fatal("shared service/home")
	}
	if e1.service.client.cmd.Process.Pid == e2.service.client.cmd.Process.Pid {
		t.Fatal("shared process")
	}
	if got := e1.service.client.cmd.Env; !containsEnv(got, "CODEX_HOME="+e1.service.home) || containsEnv(got, "OPENAI_API_KEY=must-not-be-used") {
		t.Fatal("environment not isolated")
	}
	// Повторный polling сохраняет текущую беседу, даже если её id отличается от fake-thread.
	e1.service.mu.Lock()
	e1.service.state.ThreadID = "existing-thread"
	e1.service.mu.Unlock()
	if w := request("GET", "/api/agent/state", one, ""); w.Code != 200 || !strings.Contains(w.Body.String(), "existing-thread") {
		t.Fatal("polling replaced thread", w.Body.String())
	}
	// Имитируем перезапуск сервиса: аккаунт остаётся на диске, беседа подключается сама.
	e1.service.Close()
	if err := e1.reset(users.workspace, users.binary, e1.service.home); err != nil {
		t.Fatal(err)
	}
	if w := request("GET", "/api/agent/state", one, ""); w.Code != 200 || !strings.Contains(w.Body.String(), `"connected":true`) {
		t.Fatal("saved account did not reconnect", w.Body.String())
	}
	// Email в теле запроса игнорируется: logout затрагивает только JWT-владельца.
	if w := request("POST", "/api/agent/logout", one, `{"email":"two@example.com"}`); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	if w := request("GET", "/api/agent/state", two, ""); !strings.Contains(w.Body.String(), "two@example.com") {
		t.Fatal(w.Body.String())
	}
	if w := request("GET", "/api/agent/state", one, ""); strings.Contains(w.Body.String(), "fake-thread") {
		t.Fatal("old thread retained")
	}
	// Повторный вход и новая беседа работают без перезапуска Go.
	for _, action := range []string{"login", "connect"} {
		if w := request("POST", "/api/agent/"+action, one, "{}"); w.Code != 200 {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	e1.service.mu.Lock()
	e1.service.state.Busy = true
	e1.service.mu.Unlock()
	if w := request("POST", "/api/agent/logout", one, "{}"); w.Code != 409 {
		t.Fatal("logout interrupted busy turn", w.Code)
	}
	// Общий выход разрешён во время задачи и удаляет персональную авторизацию.
	if w := request("POST", "/api/agent/logout-all", one, "{}"); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	if w := request("GET", "/api/agent/state", one, ""); strings.Contains(w.Body.String(), "one@example.com") || strings.Contains(w.Body.String(), "fake-thread") {
		t.Fatal("logout-all retained account or thread", w.Body.String())
	}
}

func containsEnv(values []string, want string) bool {
	for _, value := range values {
		if value == want {
			return true
		}
	}
	return false
}

func TestHomeRejectsTraversalAndSymlinks(t *testing.T) {
	for _, email := range []string{"../other", "a/b@example.com", "", "a\\b@example.com"} {
		if _, err := userHome(t.TempDir(), email); err == nil {
			t.Fatal("invalid email accepted", email)
		}
	}
	root := t.TempDir()
	if err := os.Symlink(t.TempDir(), filepath.Join(root, "one@example.com")); err != nil {
		t.Fatal(err)
	}
	if _, err := userHome(root, "one@example.com"); err == nil {
		t.Fatal("symlink accepted")
	}
}
