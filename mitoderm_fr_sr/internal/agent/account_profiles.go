package agent

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
)

// Все методы вызываются под userAgent.mu: переключение не пересекается с задачей/подготовкой.
func (e *userAgent) initializeProfiles(workspace, binary, home string) error {
	e.workspace, e.binary, e.baseHome = workspace, binary, home
	e.profiles = map[string]*accountProfile{"default": {ID: "default"}}
	e.activeAccountID = "default"
	if err := e.loadProfiles(); err != nil {
		return err
	}
	active := e.profiles[e.activeAccountID]
	if err := e.ensureProfile(active); err != nil {
		return err
	}
	e.service, e.handler = active.service, active.handler
	return nil
}
func (e *userAgent) profilesBusy() bool {
	for _, profile := range e.profiles {
		if profile.service != nil {
			profile.service.mu.Lock()
			busy := profile.service.state.Busy || profile.service.preparing
			profile.service.mu.Unlock()
			if busy {
				return true
			}
		}
	}
	return false
}
func (e *userAgent) addAccount(ctx context.Context) error {
	if e.profilesBusy() || e.pendingAccountID != "" {
		return errors.New("Дождитесь завершения задачи или входа в аккаунт")
	}
	e.service.mu.Lock()
	login := e.service.state.Login
	e.service.mu.Unlock()
	if login != nil {
		return errors.New("Сначала завершите текущий вход")
	}
	id, err := newAccountID()
	if err != nil {
		return err
	}
	if e.profiles[id] != nil {
		return errors.New("profile UID collision")
	}
	profile := &accountProfile{ID: id}
	if err = e.ensureProfile(profile); err != nil {
		return err
	}
	if err = profile.service.login(ctx); err != nil {
		profile.service.Close()
		return err
	}
	e.profiles[id] = profile
	e.pendingAccountID = id
	return nil
}
func (e *userAgent) syncProfiles(ctx context.Context) error {
	e.service.mu.Lock()
	account := e.service.state.Account
	e.service.mu.Unlock()
	e.profiles[e.activeAccountID].Account = account
	if e.pendingAccountID != "" {
		pending := e.profiles[e.pendingAccountID]
		if err := pending.service.readAccount(ctx); err != nil {
			return err
		}
		pending.service.mu.Lock()
		account := pending.service.state.Account
		message := pending.service.state.Error
		pending.service.mu.Unlock()
		if account != nil {
			pending.Account = account
			e.pendingAccountID = ""
		} else if message != "" {
			// Сохраняем возможность отменить вход через UI даже после ошибки OAuth.
			e.service.mu.Lock()
			e.service.state.Error = "Вход в добавляемый аккаунт не завершен. Отмените его и повторите."
			e.service.mu.Unlock()
		}
	}
	if err := e.saveProfiles(); err != nil {
		return err
	}
	e.service.mu.Lock()
	e.service.state.Accounts = e.profileState()
	e.service.state.ActiveAccountID = e.activeAccountID
	e.service.state.AddingAccount = e.pendingAccountID != ""
	e.service.state.PendingLogin = nil
	if pending := e.profiles[e.pendingAccountID]; pending != nil {
		pending.service.mu.Lock()
		e.service.state.PendingLogin = pending.service.state.Login
		pending.service.mu.Unlock()
	}
	e.service.mu.Unlock()
	return nil
}
func (e *userAgent) activateAccount(ctx context.Context, id string) error {
	if e.profilesBusy() || e.pendingAccountID != "" {
		return errors.New("Сначала завершите задачу или вход")
	}
	profile := e.profiles[id]
	if profile == nil || profile.Account == nil {
		return errors.New("Аккаунт не найден")
	}
	if err := e.ensureProfile(profile); err != nil {
		return err
	}
	if _, err := profile.service.accountClient(ctx); err != nil {
		return err
	}
	if err := profile.service.readAccount(ctx); err != nil {
		return err
	}
	profile.service.mu.Lock()
	available := profile.service.state.Account != nil
	profile.service.mu.Unlock()
	if !available {
		return errors.New("Авторизация аккаунта истекла. Повторите вход.")
	}
	previousID, previousService, previousHandler := e.activeAccountID, e.service, e.handler
	e.activeAccountID, e.service, e.handler = id, profile.service, profile.handler
	if err := e.saveProfiles(); err != nil {
		e.activeAccountID, e.service, e.handler = previousID, previousService, previousHandler
		return err
	}
	return nil
}
func (e *userAgent) cancelAccount(ctx context.Context) error {
	profile := e.profiles[e.pendingAccountID]
	if profile == nil {
		return nil
	}
	if err := profile.service.logout(ctx); err != nil {
		return err
	}
	profile.service.Close()
	delete(e.profiles, profile.ID)
	e.pendingAccountID = ""
	return nil
}
func (e *userAgent) closeProfiles() {
	for _, profile := range e.profiles {
		if profile.service != nil {
			profile.service.Close()
		}
	}
}
func (e *userAgent) logoutAccounts(ctx context.Context) error {
	// Общий выход отзывается для всех сохраненных локальных профилей, даже не запущенных.
	for _, profile := range e.profiles {
		if err := e.ensureProfile(profile); err != nil {
			return err
		}
		if err := profile.service.logout(ctx); err != nil {
			return err
		}
		profile.service.Close()
		profile.Account = nil
	}
	e.pendingAccountID = ""
	e.activeAccountID = "default"
	if err := e.reset(e.workspace, e.binary, e.baseHome); err != nil {
		return err
	}
	return e.saveProfiles()
}
func (e *userAgent) accountAction(w http.ResponseWriter, r *http.Request, ctx context.Context, action string) bool {
	if !strings.HasPrefix(action, "accounts/") {
		return false
	}
	if r.Method != "POST" {
		http.Error(w, "Method not allowed", 405)
		return true
	}
	var err error
	switch action {
	case "accounts/add":
		var body struct{}
		err = decode(w, r, &body)
		if err == nil {
			err = e.addAccount(ctx)
		}
	case "accounts/activate":
		var body struct {
			ID string `json:"accountId"`
		}
		err = decode(w, r, &body)
		if err == nil {
			err = e.activateAccount(ctx, body.ID)
		}
	case "accounts/cancel":
		var body struct{}
		err = decode(w, r, &body)
		if err == nil {
			err = e.cancelAccount(ctx)
		}
	default:
		http.NotFound(w, r)
		return true
	}
	if err != nil {
		http.Error(w, err.Error(), 409)
	} else {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]bool{"ok": true})
	}
	return true
}
