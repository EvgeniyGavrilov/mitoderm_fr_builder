package agent

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
)

// Метаданные не содержат токенов. Credentials остаются в CODEX_HOME каждого профиля.
type accountProfile struct {
	ID      string   `json:"id"`
	Account *Account `json:"account,omitempty"`
	service *Service
	handler http.Handler
}
type accountProfileView struct {
	ID      string   `json:"id"`
	Account *Account `json:"account"`
}
type accountProfileFile struct {
	Active   string               `json:"activeAccountId"`
	Profiles []accountProfileView `json:"accounts"`
}

var accountProfileID = regexp.MustCompile(`^account_[a-f0-9]{32}$`)

const accountProfileFileName = "openai-accounts.json"

// default сохраняет прежний путь, чтобы текущий аккаунт не требовал миграции credentials.
func profileHome(base, id string) string {
	if id == "default" {
		return base
	}
	return filepath.Join(base, "accounts", id)
}
func newAccountID() (string, error) {
	value := make([]byte, 16)
	_, err := rand.Read(value)
	return "account_" + hex.EncodeToString(value), err
}

func (e *userAgent) profileState() []accountProfileView {
	result := []accountProfileView{}
	for _, profile := range e.profiles {
		if profile.Account != nil {
			copy := *profile.Account
			result = append(result, accountProfileView{ID: profile.ID, Account: &copy})
		}
	}
	sort.Slice(result, func(i, j int) bool { return result[i].ID < result[j].ID })
	return result
}
func (e *userAgent) loadProfiles() error {
	root, err := os.OpenRoot(e.baseHome)
	if err != nil {
		return err
	}
	defer root.Close()
	info, err := root.Lstat(accountProfileFileName)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() || info.Size() > 1<<20 {
		return errors.New("invalid OpenAI profiles file")
	}
	data, err := root.ReadFile(accountProfileFileName)
	if err != nil {
		return err
	}
	var stored accountProfileFile
	if err = json.Unmarshal(data, &stored); err != nil {
		return err
	}
	seen := map[string]bool{}
	for _, item := range stored.Profiles {
		if item.ID != "default" && !accountProfileID.MatchString(item.ID) {
			return errors.New("invalid OpenAI profile ID")
		}
		if seen[item.ID] || item.Account == nil {
			return errors.New("invalid OpenAI profile entry")
		}
		seen[item.ID] = true
		e.profiles[item.ID] = &accountProfile{ID: item.ID, Account: item.Account}
	}
	if stored.Active != "" {
		if e.profiles[stored.Active] == nil {
			return errors.New("active OpenAI profile not found")
		}
		e.activeAccountID = stored.Active
	}
	e.persistedProfiles = string(data)
	return nil
}
func (e *userAgent) saveProfiles() error {
	data, err := json.MarshalIndent(accountProfileFile{Active: e.activeAccountID, Profiles: e.profileState()}, "", "  ")
	if err != nil {
		return err
	}
	// Если активный профиль разлогинен, после перезапуска используем пустой default.
	if e.profiles[e.activeAccountID].Account == nil {
		data, err = json.MarshalIndent(accountProfileFile{Active: "default", Profiles: e.profileState()}, "", "  ")
		if err != nil {
			return err
		}
	}
	if string(data) == e.persistedProfiles {
		return nil
	}
	root, err := os.OpenRoot(e.baseHome)
	if err != nil {
		return err
	}
	defer root.Close()
	id, err := newAccountID()
	if err != nil {
		return err
	}
	temporary := "." + id + ".tmp"
	file, err := root.OpenFile(temporary, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(temporary)
	_, writeErr := file.Write(data)
	syncErr := file.Sync()
	closeErr := file.Close()
	if err = errors.Join(writeErr, syncErr, closeErr); err != nil {
		return err
	}
	if err = root.Rename(temporary, accountProfileFileName); err != nil {
		return err
	}
	e.persistedProfiles = string(data)
	return nil
}
func (e *userAgent) ensureProfile(profile *accountProfile) error {
	if profile.service != nil {
		return nil
	}
	if profile.ID != "default" && !accountProfileID.MatchString(profile.ID) {
		return fmt.Errorf("invalid profile ID")
	}
	home := profileHome(e.baseHome, profile.ID)
	// Не допускаем подмену accounts или папки профиля символьной ссылкой.
	for _, dir := range []string{filepath.Dir(home), home} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			return err
		}
		info, err := os.Lstat(dir)
		if err != nil {
			return err
		}
		if !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
			return errors.New("invalid profile directory")
		}
	}
	profile.service = New(e.workspace, e.binary)
	profile.service.home = home
	mux := http.NewServeMux()
	profile.service.Register(mux)
	profile.handler = mux
	return nil
}
