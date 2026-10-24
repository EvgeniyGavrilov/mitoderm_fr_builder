// Package entityversion управляет паспортами сущностей и метаданными их версий.
package entityversion

import (
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"path"
	"sort"
	"strconv"
	"strings"
	"sync"
)

var mu sync.Mutex
var ErrUnmigrated = errors.New("identity has no version passport")

type Passport struct {
	SchemaVersion      int                      `json:"schemaVersion"`
	ID                 string                   `json:"id"`
	Kind               projectconfig.EntityKind `json:"kind"`
	RecommendedVersion string                   `json:"recommendedVersion"`
	NextVersionNumber  int                      `json:"nextVersionNumber"`
	Versions           []string                 `json:"versions"`
}

func (p Passport) Validate() error {
	return (projectconfig.Entity{SchemaVersion: p.SchemaVersion, ID: p.ID, Kind: string(p.Kind), Name: p.ID, RecommendedVersion: p.RecommendedVersion, NextVersionNumber: p.NextVersionNumber, Versions: p.Versions}).Validate()
}

type Store struct{ Frontend string }

func New(frontend string) *Store { return &Store{Frontend: frontend} }

func (s *Store) open(kind projectconfig.EntityKind, id string) (*os.Root, projectconfig.Config, projectconfig.VersionLocation, error) {
	config, err := projectconfig.Load(s.Frontend)
	if err != nil {
		return nil, config, projectconfig.VersionLocation{}, err
	}
	location, err := config.LocateVersion(kind, id, "v1")
	if err != nil {
		return nil, config, location, err
	}
	root, err := os.OpenRoot(s.Frontend)
	if err != nil {
		return nil, config, location, err
	}
	if err = guard(root, location.IdentityPath); err != nil {
		root.Close()
		return nil, config, location, err
	}
	return root, config, location, nil
}
func guard(root *os.Root, name string) error {
	parts := strings.Split(name, "/")
	for i := range parts {
		info, err := root.Lstat(strings.Join(parts[:i+1], "/"))
		if err != nil {
			return err
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return fmt.Errorf("symlink in entity path")
		}
	}
	return nil
}
func readPassport(root *os.Root, name string, kind projectconfig.EntityKind, id string) (Passport, map[string]json.RawMessage, error) {
	data, err := root.ReadFile(name)
	if err != nil {
		return Passport{}, nil, err
	}
	var p Passport
	var raw map[string]json.RawMessage
	if json.Unmarshal(data, &p) != nil || json.Unmarshal(data, &raw) != nil {
		return p, nil, fmt.Errorf("invalid identity JSON")
	}
	if p.ID != id {
		return p, nil, fmt.Errorf("identity does not match directory")
	}
	if p.Kind == "" {
		return p, raw, ErrUnmigrated
	}
	if p.Kind != kind {
		return p, nil, fmt.Errorf("entity kind mismatch")
	}
	return p, raw, p.Validate()
}
func (s *Store) Read(kind projectconfig.EntityKind, id string) (Passport, error) {
	root, _, loc, err := s.open(kind, id)
	if err != nil {
		return Passport{}, err
	}
	defer root.Close()
	p, _, err := readPassport(root, loc.IdentityPath, kind, id)
	return p, err
}
func atomic(root *os.Root, name string, data []byte) error {
	temporary := name + "." + rand.Text() + ".tmp"
	file, err := root.OpenFile(temporary, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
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
	return root.Rename(temporary, name)
}
func writePassport(root *os.Root, name string, p Passport, raw map[string]json.RawMessage) error {
	if err := p.Validate(); err != nil {
		return err
	}
	data, _ := json.Marshal(p)
	var fields map[string]json.RawMessage
	_ = json.Unmarshal(data, &fields)
	for key, value := range fields {
		raw[key] = value
	}
	data, err := json.MarshalIndent(raw, "", "  ")
	if err != nil {
		return err
	}
	return atomic(root, name, append(data, '\n'))
}

// Reserve увеличивает счётчик до копирования; пропущенный номер после ошибки допустим.
func (s *Store) Reserve(kind projectconfig.EntityKind, id string) (string, error) {
	mu.Lock()
	defer mu.Unlock()
	root, _, loc, err := s.open(kind, id)
	if err != nil {
		return "", err
	}
	defer root.Close()
	p, raw, err := readPassport(root, loc.IdentityPath, kind, id)
	if err != nil {
		return "", err
	}
	entries, err := fs.ReadDir(root.FS(), loc.EntityRoot)
	if err != nil {
		return "", err
	}
	next := p.NextVersionNumber
	for _, entry := range entries {
		if !strings.HasPrefix(entry.Name(), "v") {
			continue
		}
		n, err := strconv.Atoi(entry.Name()[1:])
		if err == nil && n >= next {
			if n == int(^uint(0)>>1) {
				return "", fmt.Errorf("version number exhausted")
			}
			next = n + 1
		}
	}
	if next == int(^uint(0)>>1) {
		return "", fmt.Errorf("version number exhausted")
	}
	p.NextVersionNumber = next + 1
	if err = writePassport(root, loc.IdentityPath, p, raw); err != nil {
		return "", err
	}
	return fmt.Sprintf("v%d", next), nil
}
func checkVersion(root *os.Root, config projectconfig.Config, kind projectconfig.EntityKind, id, version string) error {
	loc, err := config.LocateVersion(kind, id, version)
	if err != nil {
		return err
	}
	name := path.Join(loc.VersionRoot, config.EntityFiles.VersionManifest)
	if err = guard(root, name); err != nil {
		return err
	}
	data, err := root.ReadFile(name)
	if err != nil {
		return err
	}
	var v projectconfig.Version
	if json.Unmarshal(data, &v) != nil || v.SchemaVersion != 1 || v.Version != version || path.Clean(v.Entry) != v.Entry || path.IsAbs(v.Entry) || strings.HasPrefix(v.Entry, "..") || path.Ext(v.Entry) != ".tsx" {
		return fmt.Errorf("invalid version metadata")
	}
	if v.Composition != "" && (path.Clean(v.Composition) != v.Composition || path.IsAbs(v.Composition) || strings.HasPrefix(v.Composition, "..") || path.Ext(v.Composition) != ".json") {
		return fmt.Errorf("invalid composition path")
	}
	return guard(root, path.Join(loc.VersionRoot, v.Entry))
}

// Publish делает копию доступной, не меняя рекомендацию и назначения страниц/маршрутов.
func (s *Store) Publish(kind projectconfig.EntityKind, id, version string) error {
	mu.Lock()
	defer mu.Unlock()
	root, config, loc, err := s.open(kind, id)
	if err != nil {
		return err
	}
	defer root.Close()
	p, raw, err := readPassport(root, loc.IdentityPath, kind, id)
	if err != nil {
		return err
	}
	if err = checkVersion(root, config, kind, id, version); err != nil {
		return err
	}
	for _, v := range p.Versions {
		if v == version {
			return nil
		}
	}
	p.Versions = append(p.Versions, version)
	sort.Slice(p.Versions, func(i, j int) bool {
		a, _ := strconv.Atoi(p.Versions[i][1:])
		b, _ := strconv.Atoi(p.Versions[j][1:])
		return a < b
	})
	n, _ := strconv.Atoi(version[1:])
	if p.NextVersionNumber <= n {
		p.NextVersionNumber = n + 1
	}
	return writePassport(root, loc.IdentityPath, p, raw)
}
func (s *Store) SetRecommended(kind projectconfig.EntityKind, id, version string) error {
	mu.Lock()
	defer mu.Unlock()
	root, config, loc, err := s.open(kind, id)
	if err != nil {
		return err
	}
	defer root.Close()
	p, raw, err := readPassport(root, loc.IdentityPath, kind, id)
	if err != nil {
		return err
	}
	found := false
	for _, v := range p.Versions {
		found = found || v == version
	}
	if !found {
		return fmt.Errorf("version is not published")
	}
	if err = checkVersion(root, config, kind, id, version); err != nil {
		return err
	}
	previous := p
	p.RecommendedVersion = version
	if err = writePassport(root, loc.IdentityPath, p, raw); err != nil {
		return err
	}
	if err := s.refreshProjection(); err != nil {
		if rollbackErr := writePassport(root, loc.IdentityPath, previous, raw); rollbackErr != nil {
			return fmt.Errorf("%w; rollback: %v", err, rollbackErr)
		}
		return err
	}
	return nil
}
