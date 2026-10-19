package figma

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"net/mail"
	"os"
	"strings"
	"sync"
	"time"
)

type Options struct {
	DesignContext bool `json:"designContext"`
	Screenshot    bool `json:"screenshot"`
	Metadata      bool `json:"metadata"`
	Variables     bool `json:"variables"`
}
type SourceInput struct {
	Name        string  `json:"name"`
	Description string  `json:"description"`
	URL         string  `json:"url"`
	Options     Options `json:"options"`
}
type SourceRecord struct {
	SourceInput
	ID           string `json:"id"`
	Email        string `json:"email"`
	ConnectionID string `json:"connectionId"`
}

// Reader добавляет получение данных, не меняя простой контракт проверки доступа Provider.
type Reader interface {
	Read(context.Context, Target, Options) (string, error)
}
type Sources struct {
	mu         sync.Mutex
	home       string
	provider   Provider
	connection string
	functions  map[string]func(context.Context) (string, error)
}

func NewSources(home string, provider Provider, connection string) *Sources {
	return &Sources{home: home, provider: provider, connection: connection, functions: map[string]func(context.Context) (string, error){}}
}
func (s *Sources) load(root *os.Root) ([]SourceRecord, error) {
	info, err := root.Lstat("figma-mockups.json")
	if errors.Is(err, os.ErrNotExist) {
		return []SourceRecord{}, nil
	}
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || info.Size() > 1<<20 {
		return nil, errors.New("invalid source store")
	}
	data, err := root.ReadFile("figma-mockups.json")
	if err != nil {
		return nil, err
	}
	var records []SourceRecord
	err = json.Unmarshal(data, &records)
	return records, err
}
func (s *Sources) restore(records []SourceRecord) {
	for _, record := range records {
		s.functions[record.ID] = s.factory(record)
	}
}

// Функция захватывает описание, но не токен. При выполнении проверяет текущий аккаунт.
func (s *Sources) factory(record SourceRecord) func(context.Context) (string, error) {
	return func(ctx context.Context) (string, error) {
		email, err := s.provider.Email(ctx)
		if err != nil {
			return "", err
		}
		if !strings.EqualFold(email, record.Email) || record.ConnectionID != s.connection {
			return "", errors.New("source belongs to another Figma account")
		}
		target, err := ParseTarget(record.URL)
		if err != nil {
			return "", err
		}
		reader, ok := s.provider.(Reader)
		if !ok {
			return "", errors.New("provider cannot read source data")
		}
		return reader.Read(ctx, target, record.Options)
	}
}
func (s *Sources) List() ([]SourceRecord, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := os.OpenRoot(s.home)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	records, err := s.load(root)
	if err == nil {
		s.restore(records)
	}
	return records, err
}
func (s *Sources) Resolve(ctx context.Context, id string) (string, error) {
	if _, err := s.List(); err != nil {
		return "", err
	}
	s.mu.Lock()
	fn := s.functions[id]
	s.mu.Unlock()
	if fn == nil {
		return "", errors.New("source not found")
	}
	return fn(ctx)
}
func validateSource(input *SourceInput) error {
	input.Name = strings.TrimSpace(input.Name)
	input.Description = strings.TrimSpace(input.Description)
	input.URL = strings.TrimSpace(input.URL)
	if len([]rune(input.Name)) < 1 || len([]rune(input.Name)) > 100 || len([]rune(input.Description)) < 1 || len([]rune(input.Description)) > 2000 {
		return errors.New("Укажите название (до 100 символов) и описание (до 2000 символов)")
	}
	target, err := ParseTarget(input.URL)
	if err != nil {
		return err
	}
	if !input.Options.DesignContext && !input.Options.Screenshot && !input.Options.Metadata && !input.Options.Variables {
		return errors.New("Выберите хотя бы один вид данных")
	}
	if target.NodeID == "" && (input.Options.Screenshot || input.Options.DesignContext || input.Options.Variables) {
		return errors.New("Для выбранных данных нужна ссылка на элемент с node-id")
	}
	return nil
}
func (s *Sources) Add(ctx context.Context, input SourceInput) (SourceRecord, error) {
	if err := validateSource(&input); err != nil {
		return SourceRecord{}, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	target, _ := ParseTarget(input.URL)
	email, err := s.provider.Email(ctx)
	if err != nil {
		return SourceRecord{}, err
	}
	address, parseErr := mail.ParseAddress(email)
	if parseErr != nil || address.Address != email {
		return SourceRecord{}, errors.New("invalid Figma identity")
	}
	if err = s.provider.Check(ctx, target); err != nil {
		return SourceRecord{}, err
	}
	root, err := os.OpenRoot(s.home)
	if err != nil {
		return SourceRecord{}, err
	}
	defer root.Close()
	records, err := s.load(root)
	if err != nil {
		return SourceRecord{}, err
	}
	idBytes := make([]byte, 16)
	if _, err = rand.Read(idBytes); err != nil {
		return SourceRecord{}, err
	}
	record := SourceRecord{SourceInput: input, ID: "figma_" + hex.EncodeToString(idBytes), Email: email, ConnectionID: s.connection}
	for _, old := range records {
		if old.ID == record.ID {
			return SourceRecord{}, errors.New("source UID collision")
		}
	}
	records = append(records, record)
	data, err := json.MarshalIndent(records, "", "  ")
	if err != nil {
		return SourceRecord{}, err
	}
	if len(data) > 1<<20 {
		return SourceRecord{}, errors.New("source store is full")
	}
	temporary := "." + record.ID + ".tmp"
	defer root.Remove(temporary)
	file, err := root.OpenFile(temporary, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return SourceRecord{}, err
	}
	_, writeErr := file.Write(data)
	syncErr := file.Sync()
	closeErr := file.Close()
	if err = errors.Join(writeErr, syncErr, closeErr); err != nil {
		return SourceRecord{}, err
	}
	if err = root.Rename(temporary, "figma-mockups.json"); err != nil {
		return SourceRecord{}, err
	}
	s.functions[record.ID] = s.factory(record)
	return record, nil
}

// Источники принадлежат персональному Service за JWT middleware, а не общей карте всех пользователей.
func (s *Sources) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/agent/figma/sources", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		records, err := s.List()
		if err != nil {
			http.Error(w, "Не удалось загрузить макеты", 500)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"sources": records})
	})
	mux.HandleFunc("POST /api/agent/figma/sources", func(w http.ResponseWriter, r *http.Request) {
		var input SourceInput
		if err := decode(w, r, &input); err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		if err := validateSource(&input); err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
		defer cancel()
		record, err := s.Add(ctx, input)
		if err != nil {
			http.Error(w, "Не удалось добавить макет. Проверьте аккаунт, доступ и хранилище.", 502)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"source": record})
	})
}
