package videoassets

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path"
	"regexp"
	"strings"
)

var keyPattern = regexp.MustCompile(`^[a-zA-Z0-9_./-]+$`)
var idPattern = regexp.MustCompile(`^[a-f0-9]{32}$`)

// LocalObjects is a development adapter, rooted outside the frontend workspace.
// Close it only after the HTTP server has drained its requests.
type LocalObjects struct{ root *os.Root }

func NewLocalObjects(directory string) (*LocalObjects, error) {
	if err := os.MkdirAll(directory, 0700); err != nil {
		return nil, err
	}
	root, err := os.OpenRoot(directory)
	if err != nil {
		return nil, err
	}
	return &LocalObjects{root}, nil
}
func (s *LocalObjects) Close() error { return s.root.Close() }
func validKey(key string) bool {
	return key != "" && keyPattern.MatchString(key) && !strings.HasPrefix(key, "/") && path.Clean(key) == key && !strings.HasPrefix(key, "../") && key != ".." && key != "."
}
func (s *LocalObjects) Put(ctx context.Context, key string, input io.Reader) error {
	if !validKey(key) {
		return errors.New("invalid object key")
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	if err := s.root.MkdirAll(path.Dir(key), 0700); err != nil {
		return err
	}
	temp := ".upload-" + identifier()
	f, err := s.root.OpenFile(temp, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	defer s.root.Remove(temp)
	_, copyErr := io.Copy(f, input)
	syncErr := f.Sync()
	closeErr := f.Close()
	for _, err := range []error{copyErr, syncErr, closeErr, ctx.Err()} {
		if err != nil {
			return err
		}
	}
	return s.root.Rename(temp, key)
}

type sectionReader struct {
	io.Reader
	io.Closer
}

func (s *LocalObjects) OpenRange(ctx context.Context, key string, offset, length int64) (io.ReadCloser, error) {
	if !validKey(key) || offset < 0 || length < 0 {
		return nil, errors.New("invalid object range")
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	f, err := s.root.Open(key)
	if err != nil {
		return nil, err
	}
	return &sectionReader{io.NewSectionReader(f, offset, length), f}, nil
}
func (s *LocalObjects) Delete(ctx context.Context, key string) error {
	if !validKey(key) {
		return errors.New("invalid object key")
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	return s.root.Remove(key)
}

// LocalCatalog is a single-process development catalog. Do not share it between
// replicas; replace this adapter with a transactional DB before scaling the API.
type LocalCatalog struct{ objects *LocalObjects }

func NewLocalCatalog(directory string) (*LocalCatalog, error) {
	objects, err := NewLocalObjects(directory)
	if err != nil {
		return nil, err
	}
	return &LocalCatalog{objects}, nil
}
func (s *LocalCatalog) Close() error { return s.objects.Close() }
func catalogKey(asset, revision string) (string, error) {
	if !idPattern.MatchString(asset) || !idPattern.MatchString(revision) {
		return "", os.ErrNotExist
	}
	return asset + "/" + revision + ".json", nil
}
func (s *LocalCatalog) Create(ctx context.Context, revision Revision) error {
	key, err := catalogKey(revision.AssetID, revision.ID)
	if err != nil {
		return err
	}
	// Source keys are private catalog data, not part of public scene references.
	data, err := json.Marshal(struct {
		Revision
		Key string `json:"objectKey"`
	}{revision, revision.OriginalKey})
	if err != nil {
		return err
	}
	if _, err = s.objects.root.Stat(key); !os.IsNotExist(err) {
		return errors.New("revision already exists")
	}
	return s.objects.Put(ctx, key, strings.NewReader(string(data)))
}
func (s *LocalCatalog) Get(ctx context.Context, asset, revision string) (Revision, error) {
	key, err := catalogKey(asset, revision)
	if err != nil {
		return Revision{}, err
	}
	if err = ctx.Err(); err != nil {
		return Revision{}, err
	}
	data, err := s.objects.root.ReadFile(key)
	if err != nil {
		return Revision{}, err
	}
	var record struct {
		Revision
		Key string `json:"objectKey"`
	}
	if err = json.Unmarshal(data, &record); err != nil {
		return Revision{}, err
	}
	record.OriginalKey = record.Key
	return record.Revision, nil
}
