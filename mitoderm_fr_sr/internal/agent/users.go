package agent

import (
	"context"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"

	"mitoderm.local/service/internal/auth"
)

// Users хранит отдельные профили OpenAI и их беседы для каждого пользователя редактора.
// Это ещё не менеджер нескольких чатов: email берётся исключительно из JWT middleware.
type Users struct {
	mu                           sync.Mutex
	entries                      map[string]*userAgent
	workspace, binary, directory string
}
type userAgent struct {
	workspace, binary, baseHome                          string
	profiles                                             map[string]*accountProfile
	activeAccountID, pendingAccountID, persistedProfiles string
	mu                                                   sync.Mutex // Смена аккаунта не пересекается с отправкой сообщения.
	login                                                string
	service                                              *Service
	handler                                              http.Handler
}

// NewUsers не запускает Codex и не требует авторизации OpenAI при запуске Go.
func NewUsers(workspace, binary, directory string) *Users {
	return &Users{workspace: workspace, binary: binary, directory: directory, entries: make(map[string]*userAgent)}
}

// userHome запрещает разделители путей и ссылки на чужие каталоги.
func userHome(directory, email string) (string, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	if !regexp.MustCompile(`^[a-z0-9][a-z0-9._+-]*@[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$`).MatchString(email) {
		return "", fmt.Errorf("у пользователя редактора должен быть корректный email")
	}
	// Папка агента отдельна от общей рабочей папки frontend.
	home := filepath.Join(directory, email, "codex")
	for _, path := range []string{directory, filepath.Dir(home), home} {
		if err := os.MkdirAll(path, 0700); err != nil {
			return "", err
		}
		info, err := os.Lstat(path)
		if err != nil {
			return "", err
		}
		if !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
			return "", fmt.Errorf("agent directory must not be a symlink")
		}
	}
	return home, nil
}

// entry выдаёт собственный процесс и историю; браузер не выбирает email или путь.
func (u *Users) entry(user auth.User) (*userAgent, error) {
	u.mu.Lock()
	defer u.mu.Unlock()
	email := strings.ToLower(strings.TrimSpace(user.Email))
	if current := u.entries[email]; current != nil {
		if current.login != user.Login {
			return nil, fmt.Errorf("email already belongs to another user")
		}
		return current, nil
	}
	home, err := userHome(u.directory, email)
	if err != nil {
		return nil, err
	}
	current := &userAgent{login: user.Login}
	if err := current.initializeProfiles(u.workspace, u.binary, home); err != nil {
		return nil, err
	}
	u.entries[email] = current
	return current, nil
}

// reset вызывается после выхода: старый thread не используется новым аккаунтом.
func (e *userAgent) reset(workspace, binary, home string) error {
	e.service = New(workspace, binary)
	e.service.home = home
	mux := http.NewServeMux()
	e.service.Register(mux)
	e.handler = mux
	if e.profiles != nil {
		e.profiles[e.activeAccountID].service = e.service
		e.profiles[e.activeAccountID].handler = e.handler
		e.profiles[e.activeAccountID].Account = nil
	}
	return nil
}

// ServeHTTP выполняется после RequireEditor; самостоятельный доступ запрещён.
func (u *Users) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.CurrentUser(r)
	if !ok {
		http.Error(w, "Требуется вход в редактор", 401)
		return
	}
	e, err := u.entry(user)
	if err != nil {
		http.Error(w, err.Error(), 400)
		return
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
	defer cancel()
	s := e.service
	action := strings.TrimPrefix(r.URL.Path, "/api/agent/")
	if e.pendingAccountID != "" && (action == "login" || action == "logout") {
		http.Error(w, "Сначала завершите или отмените добавление аккаунта", 409)
		return
	}
	if e.accountAction(w, r, ctx, action) {
		return
	}
	if action == "logout-all" && r.Method == "POST" {
		if err = e.logoutAccounts(ctx); err != nil {
			http.Error(w, "Не удалось выйти из всех аккаунтов", 502)
		} else {
			respond(w, map[string]bool{"ok": true})
		}
		return
	}

	if (action == "login" || action == "logout" || action == "logout-all") && r.Method == "POST" {
		s.mu.Lock()
		busy := s.state.Busy
		s.mu.Unlock()
		if busy && action != "logout-all" {
			http.Error(w, "Сначала остановите текущую задачу", 409)
			return
		}
		if action == "login" {
			err = s.login(ctx)
		} else {
			err = s.logout(ctx)
		}
		if err != nil {
			http.Error(w, err.Error(), 502)
			return
		}
		if action == "logout" || action == "logout-all" {
			s.Close()
			if err := e.reset(u.workspace, u.binary, s.home); err != nil {
				http.Error(w, "Не удалось перезапустить чат", 500)
				return
			}
			if err := e.saveProfiles(); err != nil {
				http.Error(w, "Не удалось сохранить список аккаунтов", 500)
				return
			}
		}
		respond(w, map[string]bool{"ok": true})
		return
	}
	if action == "state" || action == "connect" || action == "message" {
		// Открытие чата запускает транспорт и читает сохранённый аккаунт из CODEX_HOME.
		polling := action == "state" && r.Method == "GET"
		if polling || (action == "connect" && r.Method == "POST") {
			if _, err = s.accountClient(ctx); err != nil {
				http.Error(w, err.Error(), 502)
				return
			}
		}
		if err = s.readAccount(ctx); err != nil {
			http.Error(w, err.Error(), 502)
			return
		}
		s.mu.Lock()
		signedIn := s.state.Account != nil
		s.mu.Unlock()
		if action != "state" && !signedIn {
			http.Error(w, "Войдите в OpenAI", 409)
			return
		}
		// После OAuth создаём беседу автоматически; connect сохраняет уже открытую беседу.
		if polling && signedIn {
			if err = s.connect(ctx); err != nil {
				http.Error(w, err.Error(), 502)
				return
			}
		}
	}
	if action == "state" && r.Method == "GET" {
		if err = e.syncProfiles(ctx); err != nil {
			http.Error(w, "Не удалось обновить список аккаунтов", 502)
			return
		}
	}
	e.handler.ServeHTTP(w, r)
}

// Close завершает только процессы, созданные приложением.
func (u *Users) Close() {
	u.mu.Lock()
	defer u.mu.Unlock()
	for _, e := range u.entries {
		e.mu.Lock()
		e.closeProfiles()
		e.mu.Unlock()
	}
}
