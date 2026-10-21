package images

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
)

type Input struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	URL         string `json:"url,omitempty"`
}
type Record struct {
	Input
	ID     string `json:"id"`
	File   string `json:"file"`
	Mime   string `json:"mime"`
	Size   int    `json:"size"`
	SHA256 string `json:"sha256,omitempty"`
}
type Store struct {
	mu        sync.Mutex
	home      string
	client    *http.Client
	functions map[string]func(context.Context) (string, error)
}

var identifier = regexp.MustCompile(`^image_[a-f0-9]{32}$`)

func New(home string, client *http.Client) *Store {
	if client == nil {
		client = downloadClient()
	}
	return &Store{home: home, client: client, functions: map[string]func(context.Context) (string, error){}}
}
func (s *Store) load(root *os.Root) ([]Record, error) {
	info, err := root.Lstat("images.json")
	if errors.Is(err, os.ErrNotExist) {
		return []Record{}, nil
	}
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || info.Size() > 1<<20 {
		return nil, errors.New("invalid image catalog")
	}
	data, err := root.ReadFile("images.json")
	if err != nil {
		return nil, err
	}
	var records []Record
	if err = json.Unmarshal(data, &records); err != nil {
		return nil, err
	}
	seen := map[string]bool{}
	for _, r := range records {
		if !identifier.MatchString(r.ID) || seen[r.ID] || (r.Mime != "image/png" && r.Mime != "image/jpeg") || r.File != fileName(r.ID, r.Mime) {
			return nil, errors.New("invalid image record")
		}
		seen[r.ID] = true
	}
	return records, nil
}
func fileName(id, mime string) string {
	if mime == "image/png" {
		return id + ".png"
	}
	return id + ".jpg"
}
func (s *Store) restore(records []Record) {
	s.functions = map[string]func(context.Context) (string, error){}
	for _, record := range records {
		s.functions[record.ID] = func(ctx context.Context) (string, error) {
			if err := ctx.Err(); err != nil {
				return "", err
			}
			data, err := s.Content(record.ID)
			if err != nil {
				return "", err
			}
			return stringMustJSON(map[string]any{"provider": "Local image", "name": record.Name, "description": record.Description, "url": record.URL, "localPath": filepath.Join(s.home, record.File), "mime": record.Mime, "bytes": len(data)}), nil
		}
	}
}
func stringMustJSON(value any) string {
	data, _ := json.MarshalIndent(value, "", "  ")
	return string(data)
}
func (s *Store) List() ([]Record, error) {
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
func (s *Store) Resolve(ctx context.Context, id string) (string, error) {
	if _, err := s.List(); err != nil {
		return "", err
	}
	s.mu.Lock()
	fn := s.functions[id]
	s.mu.Unlock()
	if fn == nil {
		return "", errors.New("image not found")
	}
	return fn(ctx)
}
func (s *Store) Content(id string) ([]byte, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := os.OpenRoot(s.home)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	records, err := s.load(root)
	if err != nil {
		return nil, err
	}
	for _, r := range records {
		if r.ID == id {
			info, err := root.Lstat(r.File)
			if err != nil {
				return nil, err
			}
			if !info.Mode().IsRegular() || info.Size() > MaxBytes {
				return nil, errors.New("invalid image file")
			}
			return root.ReadFile(r.File)
		}
	}
	return nil, errors.New("image not found")
}
func (s *Store) save(root *os.Root, records []Record) error {
	data, err := json.MarshalIndent(records, "", "  ")
	if err != nil {
		return err
	}
	if len(data) > 1<<20 {
		return errors.New("image catalog full")
	}
	var uid [16]byte
	if _, err = rand.Read(uid[:]); err != nil {
		return err
	}
	name := ".images-" + hex.EncodeToString(uid[:]) + ".tmp"
	f, err := root.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(name)
	_, we := f.Write(data)
	se := f.Sync()
	ce := f.Close()
	if err = errors.Join(we, se, ce); err != nil {
		return err
	}
	if err = root.Rename(name, "images.json"); err != nil {
		return err
	}
	s.restore(records)
	return nil
}
func (s *Store) Add(ctx context.Context, input Input, data []byte) (Record, error) {
	input.Name = strings.TrimSpace(input.Name)
	input.Description = strings.TrimSpace(input.Description)
	input.URL = strings.TrimSpace(input.URL)
	if input.Name == "" || len([]rune(input.Name)) > 100 || len([]rune(input.Description)) > 2000 {
		return Record{}, errors.New("Укажите название до 100 символов и описание до 2000")
	}
	if input.URL != "" {
		if len(data) > 0 {
			return Record{}, errors.New("Выберите файл или ссылку")
		}
		var err error
		data, err = s.download(ctx, input.URL)
		if err != nil {
			return Record{}, err
		}
	}
	if len(data) == 0 || len(data) > MaxBytes {
		return Record{}, errors.New("Нужен файл PNG или JPEG до 50 МБ")
	}
	config, format, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || (format != "png" && format != "jpeg") || config.Width < 1 || config.Height < 1 || int64(config.Width)*int64(config.Height) > 40_000_000 {
		return Record{}, errors.New("Неверное изображение PNG/JPEG или слишком большое разрешение")
	}
	if _, _, err = image.Decode(bytes.NewReader(data)); err != nil {
		return Record{}, errors.New("Изображение повреждено")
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
	// Сначала сравниваем размер, затем SHA-256 содержимого. Имя не определяет дубль.
	digest := sha256.Sum256(data)
	hash := hex.EncodeToString(digest[:])
	for _, old := range records {
		if old.Size != len(data) || (old.SHA256 != "" && old.SHA256 != hash) {
			continue
		}
		info, err := root.Lstat(old.File)
		if err != nil || !info.Mode().IsRegular() || info.Size() != int64(len(data)) {
			continue
		}
		// Проверяем и старые каталоги без sha256, а также фактический файл на диске.
		previous, err := root.ReadFile(old.File)
		if err != nil {
			return Record{}, err
		}
		previousDigest := sha256.Sum256(previous)
		if previousDigest == digest {
			return old, nil
		}
	}
	var uid [16]byte
	if _, err = rand.Read(uid[:]); err != nil {
		return Record{}, err
	}
	r := Record{Input: input, ID: "image_" + hex.EncodeToString(uid[:]), Mime: "image/" + format, Size: len(data), SHA256: hash}
	for _, old := range records {
		if old.ID == r.ID {
			return Record{}, errors.New("image UID collision")
		}
	}
	r.File = fileName(r.ID, r.Mime)
	f, err := root.OpenFile(r.File, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return Record{}, err
	}
	_, we := f.Write(data)
	se := f.Sync()
	ce := f.Close()
	if err = errors.Join(we, se, ce); err != nil {
		_ = root.Remove(r.File)
		return Record{}, err
	}
	if err = s.save(root, append(records, r)); err != nil {
		_ = root.Remove(r.File)
		return Record{}, err
	}
	return r, nil
}
func (s *Store) Delete(id string) error {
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
	for i, r := range records {
		if r.ID == id {
			if err = s.save(root, append(records[:i], records[i+1:]...)); err != nil {
				return err
			}
			return root.Remove(r.File)
		}
	}
	return errors.New("image not found")
}
