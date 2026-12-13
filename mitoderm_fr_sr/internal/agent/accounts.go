package agent

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
)

// Account — только публичные данные аккаунта. Токены остаются внутри Codex.
type Account struct {
	Type     string `json:"type"`
	Email    string `json:"email"`
	PlanType string `json:"planType"`
}

// Login — адрес входа для браузера; пароль OpenAI наше приложение не принимает.
type Login struct {
	ID              string `json:"loginId"`
	URL             string `json:"authUrl"`
	UserCode        string `json:"userCode,omitempty"`
	VerificationURL string `json:"verificationUrl,omitempty"`
}

func loginType() string {
	if os.Getenv("MITODERM_CODEX_DEVICE_LOGIN") == "1" {
		return "chatgptDeviceCode"
	}
	return "chatgpt"
}

func (login *Login) normalize() {
	if login.URL == "" {
		login.URL = login.VerificationURL
	}
}

// accountClient позволяет выполнить вход до создания thread.
func (s *Service) accountClient(ctx context.Context) (*client, error) {
	s.connectMu.Lock()
	defer s.connectMu.Unlock()
	s.mu.Lock()
	c := s.client
	s.mu.Unlock()
	return s.ensureClient(ctx, c)
}

// readAccount обновляет видимые данные без запроса к модели.
func (s *Service) readAccount(ctx context.Context) error {
	s.mu.Lock()
	c := s.client
	s.mu.Unlock()
	if c == nil {
		return nil
	}
	var result struct {
		Account *Account `json:"account"`
	}
	if err := c.call(ctx, "account/read", map[string]bool{"refreshToken": false}, &result); err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.state.Account = result.Account
	if result.Account != nil {
		s.state.Login = nil
	}
	return nil
}

// login начинает официальный browser flow. Используется локальный callback Codex.
func (s *Service) login(ctx context.Context) error {
	c, err := s.accountClient(ctx)
	if err != nil {
		return err
	}
	if err := s.readAccount(ctx); err != nil {
		return err
	}
	s.mu.Lock()
	exists := s.state.Account != nil
	pending := s.state.Login != nil
	s.state.Error = ""
	s.mu.Unlock()
	if exists {
		return fmt.Errorf("сначала выйдите из текущего аккаунта OpenAI")
	}
	if pending {
		return nil
	}
	var login Login
	if err := c.call(ctx, "account/login/start", map[string]string{"type": loginType()}, &login); err != nil {
		return err
	}
	login.normalize()
	s.mu.Lock()
	if s.loginCompletedID != login.ID {
		s.state.Login = &login
	}
	s.mu.Unlock()
	return nil
}

// logout удаляет авторизацию только этой папки. Pool затем очищает историю и процесс.
func (s *Service) logout(ctx context.Context) error {
	c, err := s.accountClient(ctx)
	if err != nil {
		return err
	}
	s.mu.Lock()
	login := s.state.Login
	s.mu.Unlock()
	if login != nil {
		if err := c.call(ctx, "account/login/cancel", map[string]string{"loginId": login.ID}, nil); err != nil {
			return err
		}
	}
	return c.call(ctx, "account/logout", nil, nil)
}

// loginEvent обрабатывается под s.mu, как и остальные события Codex.
func (s *Service) loginEvent(p packet) {
	var result struct {
		ID      string `json:"loginId"`
		Success bool   `json:"success"`
		Error   string `json:"error"`
	}
	if json.Unmarshal(p.Params, &result) != nil {
		return
	}
	s.loginCompletedID = result.ID
	s.state.Login = nil
	if !result.Success {
		s.state.Error = "Вход OpenAI не завершён: " + result.Error
	}
}
