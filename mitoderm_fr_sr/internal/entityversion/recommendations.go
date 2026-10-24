package entityversion

import (
	"bytes"
	"encoding/json"
	"io/fs"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"path"
)

// Recommendations читает только паспорта. Содержимое старого JSON не является настройкой.
func (s *Store) Recommendations() (map[string]string, error) {
	config, err := projectconfig.Load(s.Frontend)
	if err != nil {
		return nil, err
	}
	root, err := os.OpenRoot(s.Frontend)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	result := map[string]string{}
	for _, kind := range []projectconfig.EntityKind{projectconfig.ComponentKind, projectconfig.PageKind} {
		folder, _ := config.EntityRoot(kind)
		if err = guard(root, folder); os.IsNotExist(err) {
			continue
		} else if err != nil {
			return nil, err
		}
		entries, err := fs.ReadDir(root.FS(), folder)
		if err != nil {
			return nil, err
		}
		for _, entry := range entries {
			if !entry.IsDir() {
				continue
			}
			name := path.Join(folder, entry.Name(), config.EntityFiles.Identity)
			if err = guard(root, name); os.IsNotExist(err) {
				continue
			} else if err != nil {
				return nil, err
			}
			p, _, err := readPassport(root, name, kind, entry.Name())
			if err == ErrUnmigrated {
				continue
			}
			if err != nil {
				return nil, err
			}
			result[p.ID] = p.RecommendedVersion
		}
	}
	return result, nil
}
func (s *Store) RefreshProjection() error { mu.Lock(); defer mu.Unlock(); return s.refreshProjection() }
func (s *Store) refreshProjection() error {
	values, err := s.Recommendations()
	if err != nil {
		return err
	}
	config, err := projectconfig.Load(s.Frontend)
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(s.Frontend)
	if err != nil {
		return err
	}
	defer root.Close()
	data, _ := json.MarshalIndent(values, "", "  ")
	data = append(data, '\n')
	before, _ := root.ReadFile(config.Paths.LegacyVersions)
	if bytes.Equal(data, before) {
		return nil
	}
	return atomic(root, config.Paths.LegacyVersions, data)
}
