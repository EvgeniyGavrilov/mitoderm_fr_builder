// Package videoassets defines provider-independent video resources. The upload
// foundation stores originals; "uploaded" never means segmented or ready to stream.
package videoassets

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"time"
)

// ObjectStore owns bytes. Cloud adapters implement ranges without downloading a
// whole video. Keys are opaque to the application; credentials never enter JSON.
type ObjectStore interface {
	Put(context.Context, string, io.Reader) error
	OpenRange(context.Context, string, int64, int64) (io.ReadCloser, error)
	Delete(context.Context, string) error
}

// Catalog owns metadata, independently of the object storage provider. Production
// implementations use a shared database and immutable revision records.
type Catalog interface {
	Create(context.Context, Revision) error
	Get(context.Context, string, string) (Revision, error)
}

// Revision is portable scene-facing metadata. IDs survive changes of storage/CDN.
type Revision struct {
	SchemaVersion int       `json:"schemaVersion"`
	AssetID       string    `json:"assetId"`
	ID            string    `json:"revision"`
	State         string    `json:"state"`
	ContentType   string    `json:"contentType"`
	Bytes         int64     `json:"bytes"`
	SHA256        string    `json:"sha256"`
	OriginalKey   string    `json:"-"`
	CreatedAt     time.Time `json:"createdAt"`
}

// Service coordinates immutable uploads without referring to component paths.
type Service struct {
	Objects  ObjectStore
	Catalog  Catalog
	MaxBytes int64
}

var (
	ErrMedia    = errors.New("expected MP4 or WebM")
	ErrTooLarge = errors.New("video exceeds upload limit")
)

func identifier() string { return hex.EncodeToString(randomBytes()) }
func randomBytes() []byte {
	var value [16]byte
	_, err := rand.Read(value[:])
	if err != nil {
		panic(err)
	}
	return value[:]
}

// Upload persists the original before publishing metadata. Failed uploads leave
// no usable revision. A processing worker is a separate, subsequent stage.
func (s *Service) Upload(ctx context.Context, input io.Reader) (Revision, error) {
	if err := ctx.Err(); err != nil {
		return Revision{}, err
	}
	head := make([]byte, 512)
	n, err := io.ReadFull(input, head)
	if err != nil && err != io.EOF && err != io.ErrUnexpectedEOF {
		return Revision{}, err
	}
	head = head[:n]
	extension, kind := "", ""
	if n >= 12 && string(head[4:8]) == "ftyp" {
		extension, kind = "mp4", "video/mp4"
	}
	if n >= 4 && string(head[:4]) == "\x1a\x45\xdf\xa3" {
		extension, kind = "webm", "video/webm"
	}
	if extension == "" {
		return Revision{}, ErrMedia
	}
	asset := Revision{SchemaVersion: 1, AssetID: identifier(), ID: identifier(), State: "uploaded", ContentType: kind, CreatedAt: time.Now().UTC()}
	asset.OriginalKey = "originals/" + asset.AssetID + "/" + asset.ID + "." + extension
	limit := s.MaxBytes
	if limit <= 0 {
		limit = 1024 * 1024 * 1024
	}
	hash := sha256.New()
	reader := &boundedReader{ctx: ctx, source: io.TeeReader(io.MultiReader(bytes.NewReader(head), input), hash), remaining: limit}
	if err = s.Objects.Put(ctx, asset.OriginalKey, reader); err != nil {
		return Revision{}, err
	}
	asset.Bytes = limit - reader.remaining
	asset.SHA256 = hex.EncodeToString(hash.Sum(nil))
	if err = s.Catalog.Create(ctx, asset); err != nil {
		_ = s.Objects.Delete(context.WithoutCancel(ctx), asset.OriginalKey)
		return Revision{}, err
	}
	return asset, nil
}

type boundedReader struct {
	ctx       context.Context
	source    io.Reader
	remaining int64
}

func (r *boundedReader) Read(p []byte) (int, error) {
	if err := r.ctx.Err(); err != nil {
		return 0, err
	}
	if r.remaining == 0 {
		var extra [1]byte
		n, err := r.source.Read(extra[:])
		if n > 0 {
			return 0, ErrTooLarge
		}
		return 0, err
	}
	if int64(len(p)) > r.remaining {
		p = p[:r.remaining]
	}
	n, err := r.source.Read(p)
	r.remaining -= int64(n)
	return n, err
}
