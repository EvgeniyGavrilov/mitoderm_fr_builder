package figma

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"strings"
	"time"
)

// writeRecords заменяет каталог атомарно; функции обновляются только после записи.
func (s *Sources) writeRecords(root *os.Root, records []SourceRecord) error {
	data, err := json.MarshalIndent(records, "", "  ")
	if err != nil {
		return err
	}
	if len(data) > 1<<20 {
		return errors.New("source store is full")
	}
	var uid [16]byte
	if _, err = rand.Read(uid[:]); err != nil {
		return err
	}
	name := ".sources-" + hex.EncodeToString(uid[:]) + ".tmp"
	file, err := root.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(name)
	_, writeErr := file.Write(data)
	syncErr := file.Sync()
	closeErr := file.Close()
	if err = errors.Join(writeErr, syncErr, closeErr); err != nil {
		return err
	}
	if err = root.Rename(name, "figma-mockups.json"); err != nil {
		return err
	}
	s.restore(records)
	return nil
}

// Update сохраняет ID и владельца; новый URL проверяется текущим подключением.
func (s *Sources) Update(ctx context.Context, id string, input SourceInput) (SourceRecord, error) {
	if err := validateSource(&input); err != nil {
		return SourceRecord{}, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := os.OpenRoot(s.home)
	if err != nil {
		return SourceRecord{}, err
	}
	defer root.Close()
	records, err := s.load(root)
	if err != nil {
		return SourceRecord{}, err
	}
	for i, record := range records {
		if record.ID != id {
			continue
		}
		email, err := s.provider.Email(ctx)
		if err != nil {
			return SourceRecord{}, err
		}
		if !strings.EqualFold(email, record.Email) || record.ConnectionID != s.connection {
			return SourceRecord{}, errors.New("source belongs to another Figma account")
		}
		target, _ := ParseTarget(input.URL)
		if err = s.provider.Check(ctx, target); err != nil {
			return SourceRecord{}, err
		}
		record.SourceInput = input
		if _, err = s.cacheSource(ctx, root, &record, true); err != nil {
			return SourceRecord{}, err
		}
		oldCache := sourceCacheName(records[i])
		records[i] = record
		if err = s.writeRecords(root, records); err != nil {
			return SourceRecord{}, err
		}
		if oldCache != sourceCacheName(record) {
			_ = root.Remove(oldCache)
		}
		return record, nil
	}
	return SourceRecord{}, errors.New("source not found")
}

// Delete работает и без входа в Figma: это удаление локальных настроек пользователя.
func (s *Sources) Delete(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := os.OpenRoot(s.home)
	if err != nil {
		return err
	}
	defer root.Close()
	records, err := s.load(root)
	if err != nil {
		return err
	}
	for i, record := range records {
		if record.ID == id {
			if err = s.writeRecords(root, append(records[:i], records[i+1:]...)); err != nil {
				return err
			}
			_ = root.Remove(sourceCacheName(record))
			return nil
		}
	}
	return errors.New("source not found")
}
func (s *Sources) registerMutations(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/agent/figma/sources/update", func(w http.ResponseWriter, r *http.Request) {
		var input struct {
			ID string `json:"id"`
			SourceInput
		}
		if err := decode(w, r, &input); err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
		defer cancel()
		record, err := s.Update(ctx, input.ID, input.SourceInput)
		if err != nil {
			http.Error(w, "Не удалось сохранить макет. Проверьте доступ и данные.", 400)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(map[string]any{"source": record})
	})
	mux.HandleFunc("POST /api/agent/figma/sources/delete", func(w http.ResponseWriter, r *http.Request) {
		var input struct {
			ID string `json:"id"`
		}
		if err := decode(w, r, &input); err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		if err := s.Delete(input.ID); err != nil {
			http.Error(w, "Не удалось удалить макет", 400)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(w).Encode(map[string]bool{"ok": true})
	})
}
