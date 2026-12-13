package images

import (
	"errors"
	"os"
	"strings"
)

// Rename меняет только метаданные: ID, управляемый файл и chips остаются прежними.
func (s *Store) Rename(id, name string) (Record, error) {
	name = strings.TrimSpace(name)
	if name == "" || len([]rune(name)) > 100 {
		return Record{}, errors.New("Укажите название до 100 символов")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := os.OpenRoot(s.home)
	if err != nil {
		return Record{}, err
	}
	defer root.Close()
	records, err := s.load(root)
	if err != nil {
		return Record{}, err
	}
	for i := range records {
		if records[i].ID != id {
			continue
		}
		records[i].Name = name
		if err = s.save(root, records); err != nil {
			return Record{}, err
		}
		return records[i], nil
	}
	return Record{}, errors.New("image not found")
}
