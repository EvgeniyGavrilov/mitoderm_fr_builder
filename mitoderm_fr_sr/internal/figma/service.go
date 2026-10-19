// Package figma содержит общий сценарий подключения, независимый от MCP или REST.
package figma

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/mail"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"
)

// Provider — граница замены транспорта. Токены через этот контракт не передаются в UI.
// Login возвращает OAuth URL или пустую строку, если credentials уже настроены (REST).
// REST-адаптер позже реализует те же операции, сохраняя HTTP и интерфейс приложения.
type Provider interface {
	Login(context.Context) (string, error)
	Email(context.Context) (string, error)
	Check(context.Context, Target) error
}

// ErrPending означает, что OAuth еще не завершен; это не ошибка доступа к файлу.
var ErrPending = errors.New("Figma authorization pending")

type Target struct {
	FileKey string
	NodeID  string
}
type Access struct {
	URL        string `json:"url"`
	Accessible bool   `json:"accessible"`
}
type State struct {
	Status  string  `json:"status"`
	Email   string  `json:"email,omitempty"`
	AuthURL string  `json:"authUrl,omitempty"`
	Error   string  `json:"error,omitempty"`
	Access  *Access `json:"access,omitempty"`
}
type Service struct {
	mu       sync.Mutex
	provider Provider
	state    State
	deadline time.Time
}

func New(provider Provider) *Service {
	return &Service{provider: provider, state: State{Status: "notConnected"}}
}

var fileKey = regexp.MustCompile(`^[A-Za-z0-9]+$`)
var nodeID = regexp.MustCompile(`^\d+[-:]\d+$`)

// Разбираем ссылку, но не скачиваем произвольный URL пользователя (защита от SSRF).
// Для ссылки без node-id провайдер проверяет список страниц файла.
func ParseTarget(value string) (Target, error) {
	u, err := url.Parse(strings.TrimSpace(value))
	if err != nil {
		return Target{}, errors.New("Некорректная ссылка Figma")
	}
	parts := strings.Split(strings.Trim(u.Path, "/"), "/")
	if len(value) > 2048 || u.Scheme != "https" || (u.Host != "www.figma.com" && u.Host != "figma.com") || u.User != nil || len(parts) < 2 || (parts[0] != "design" && parts[0] != "file") || !fileKey.MatchString(parts[1]) {
		return Target{}, errors.New("Укажите ссылку на файл Figma Design или его элемент")
	}
	id := u.Query().Get("node-id")
	if id != "" && !nodeID.MatchString(id) {
		return Target{}, errors.New("Некорректный node-id")
	}
	return Target{FileKey: parts[1], NodeID: strings.ReplaceAll(id, "-", ":")}, nil
}
func (s *Service) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/agent/figma/session", s.handle)
	mux.HandleFunc("POST /api/agent/figma/session/login", s.handle)
	mux.HandleFunc("POST /api/agent/figma/session/check", s.handle)
}
func decode(w http.ResponseWriter, r *http.Request, value any) error {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16384))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(value); err != nil {
		return errors.New("Некорректный JSON")
	}
	if decoder.Decode(new(any)) != io.EOF {
		return errors.New("Ожидался один JSON")
	}
	return nil
}

// Запросы одного подключения выполняются последовательно, чтобы старый ответ не вернул доступ после нового входа.
func (s *Service) handle(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	w.Header().Set("Cache-Control", "no-store")
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()
	switch r.URL.Path {
	case "/api/agent/figma/session/login":
		var body struct{}
		if err := decode(w, r, &body); err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		address, err := s.provider.Login(ctx)
		if err != nil {
			http.Error(w, "Не удалось начать вход в Figma", 502)
			return
		}
		if address == "" {
			if err = s.identify(ctx); err != nil {
				http.Error(w, "Не удалось подтвердить аккаунт Figma", 502)
				return
			}
			break
		}
		u, err := url.Parse(address)
		if err != nil || u.Scheme != "https" || (u.Host != "www.figma.com" && u.Host != "figma.com") || u.User != nil {
			http.Error(w, "Недопустимый адрес авторизации Figma", 502)
			return
		}
		s.state = State{Status: "connecting", AuthURL: address}
		s.deadline = time.Now().Add(5 * time.Minute)
	case "/api/agent/figma/session":
		// Проверяем сохраненный аккаунт при открытии и повторяем проверку, пока пользователь завершает OAuth.
		if s.state.Status == "notConnected" || s.state.Status == "connecting" {
			if err := s.identify(ctx); err != nil && !errors.Is(err, ErrPending) {
				s.state.Error = "Не удалось проверить аккаунт Figma. Повторите вход."
			}
			if s.state.Status == "connecting" && time.Now().After(s.deadline) {
				s.state = State{Status: "notConnected", Error: "Время входа истекло. Попробуйте снова."}
			}
		}
	case "/api/agent/figma/session/check":
		var body struct {
			URL string `json:"url"`
		}
		if err := decode(w, r, &body); err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		target, err := ParseTarget(body.URL)
		if err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		s.state.Access = nil
		if s.state.Status != "connected" {
			http.Error(w, "Сначала войдите в Figma", 409)
			return
		}
		// Перед чтением подтверждаем актуальную личность, а не доверяем старому email.
		if err = s.identify(ctx); err != nil {
			http.Error(w, "Не удалось подтвердить аккаунт Figma. Повторите вход.", 502)
			return
		}
		if err = s.provider.Check(ctx, target); err != nil {
			http.Error(w, "Не удалось прочитать макет. Проверьте права, ссылку и лимиты Figma.", 502)
			return
		}
		s.state.Access = &Access{URL: body.URL, Accessible: true}
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(s.state)
}
func (s *Service) identify(ctx context.Context) error {
	email, err := s.provider.Email(ctx)
	if err != nil {
		s.state.Email = ""
		s.state.Access = nil
		if !errors.Is(err, ErrPending) {
			s.state.Status = "notConnected"
		}
		return err
	}
	address, err := mail.ParseAddress(email)
	if err != nil || address.Address != email {
		s.state = State{Status: "notConnected"}
		return errors.New("whoami returned invalid email")
	}
	if s.state.Email != email {
		s.state.Access = nil
	}
	s.state.Status = "connected"
	s.state.Email = email
	s.state.AuthURL = ""
	s.state.Error = ""
	return nil
}
