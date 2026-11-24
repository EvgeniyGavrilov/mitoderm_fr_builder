package videoassets

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http/httptest"
	"testing"
)

func TestUploadPersistenceAndRanges(t *testing.T) {
	dir := t.TempDir()
	objects, err := NewLocalObjects(dir + "/objects")
	if err != nil {
		t.Fatal(err)
	}
	defer objects.Close()
	catalog, err := NewLocalCatalog(dir + "/catalog")
	if err != nil {
		t.Fatal(err)
	}
	defer catalog.Close()
	service := &Service{Objects: objects, Catalog: catalog, MaxBytes: 1024}
	handler := NewHandler(service, "test-secret")
	data := append([]byte{0, 0, 0, 20, 'f', 't', 'y', 'p', 'i', 's', 'o', 'm'}, []byte("payload")...)
	request := func(method, path string, body []byte, token, byteRange string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, path, bytes.NewReader(body))
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
		}
		if byteRange != "" {
			r.Header.Set("Range", byteRange)
		}
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w
	}
	if w := request("POST", "/v1/assets", data, "", ""); w.Code != 401 {
		t.Fatalf("unprotected upload: %d", w.Code)
	}
	w := request("POST", "/v1/assets", data, "test-secret", "")
	if w.Code != 201 {
		t.Fatalf("upload: %d %s", w.Code, w.Body)
	}
	var asset Revision
	if err := json.Unmarshal(w.Body.Bytes(), &asset); err != nil {
		t.Fatal(err)
	}
	if asset.State != "uploaded" || asset.Bytes != int64(len(data)) || asset.SHA256 == "" {
		t.Fatalf("bad manifest: %+v", asset)
	}
	path := "/v1/assets/" + asset.AssetID + "/revisions/" + asset.ID
	if w = request("GET", path, nil, "test-secret", ""); w.Code != 200 {
		t.Fatalf("manifest: %d", w.Code)
	}
	if w = request("GET", path+"/original", nil, "test-secret", "bytes=4-7"); w.Code != 206 || w.Body.String() != "ftyp" || w.Header().Get("Content-Range") != "bytes 4-7/19" {
		t.Fatalf("range: %d %s %v", w.Code, w.Body, w.Header())
	}
	if w = request("GET", path+"/original", nil, "test-secret", "bytes=-7"); w.Code != 206 || w.Body.String() != "payload" {
		t.Fatalf("suffix: %d %s", w.Code, w.Body)
	}
	if w = request("HEAD", path+"/original", nil, "test-secret", ""); w.Code != 200 || w.Body.Len() != 0 {
		t.Fatal("HEAD failed")
	}
	if w = request("GET", path+"/original", nil, "test-secret", "bytes=100-200"); w.Code != 416 {
		t.Fatal("invalid range accepted")
	}
	if w = request("POST", "/v1/assets", []byte("not video"), "test-secret", ""); w.Code != 415 {
		t.Fatal("invalid media accepted")
	}
	second, err := NewLocalCatalog(dir + "/catalog")
	if err != nil {
		t.Fatal(err)
	}
	defer second.Close()
	saved, err := second.Get(context.Background(), asset.AssetID, asset.ID)
	if err != nil || saved.SHA256 != asset.SHA256 {
		t.Fatal("catalog did not survive reopening")
	}
	if _, err = objects.OpenRange(context.Background(), "../escape", 0, 1); err == nil {
		t.Fatal("unsafe key accepted")
	}
}

func TestLimitsAndCancellation(t *testing.T) {
	objects, err := NewLocalObjects(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer objects.Close()
	catalog, err := NewLocalCatalog(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer catalog.Close()
	service := &Service{Objects: objects, Catalog: catalog, MaxBytes: 16}
	data := append([]byte{0, 0, 0, 20, 'f', 't', 'y', 'p', 'i', 's', 'o', 'm'}, bytes.Repeat([]byte{1}, 32)...)
	if _, err = service.Upload(context.Background(), bytes.NewReader(data)); err != ErrTooLarge {
		t.Fatalf("limit: %v", err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err = service.Upload(ctx, bytes.NewReader(data)); err != context.Canceled {
		t.Fatalf("cancel: %v", err)
	}
	if err = objects.Put(context.Background(), "safe/file", bytes.NewReader([]byte("abcd"))); err != nil {
		t.Fatal(err)
	}
	r, err := objects.OpenRange(context.Background(), "safe/file", 1, 2)
	if err != nil {
		t.Fatal(err)
	}
	defer r.Close()
	body, _ := io.ReadAll(r)
	if string(body) != "bc" {
		t.Fatalf("range adapter: %q", body)
	}
}

// A failed DB transaction must not publish a revision or retain its original.
type rejectingCatalog struct{ created Revision }

func (c *rejectingCatalog) Create(_ context.Context, revision Revision) error {
	c.created = revision
	return io.ErrClosedPipe
}
func (c *rejectingCatalog) Get(context.Context, string, string) (Revision, error) {
	return Revision{}, io.ErrClosedPipe
}
func TestCatalogFailureRemovesOriginal(t *testing.T) {
	objects, err := NewLocalObjects(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer objects.Close()
	catalog := &rejectingCatalog{}
	service := &Service{Objects: objects, Catalog: catalog}
	_, err = service.Upload(context.Background(), bytes.NewBufferString("\x1a\x45\xdf\xa3video"))
	if err != io.ErrClosedPipe {
		t.Fatalf("catalog failure lost: %v", err)
	}
	if _, err = objects.OpenRange(context.Background(), catalog.created.OriginalKey, 0, 1); err == nil {
		t.Fatal("failed revision retained original")
	}
}
