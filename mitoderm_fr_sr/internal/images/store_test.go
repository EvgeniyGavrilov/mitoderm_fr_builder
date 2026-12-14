package images

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/png"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func picture(t *testing.T) []byte {
	t.Helper()
	var b bytes.Buffer
	if err := png.Encode(&b, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}
func TestStorePersistsFunctionsAndDeletes(t *testing.T) {
	home := t.TempDir()
	s := New(home, nil)
	data := picture(t)
	record, err := s.Add(context.Background(), Input{Name: "Reference", Description: "Layout"}, data)
	if err != nil {
		t.Fatal(err)
	}
	if record.ID == "" {
		t.Fatal("missing UID")
	}
	next := New(home, nil)
	list, err := next.List()
	if err != nil || len(list) != 1 {
		t.Fatal(list, err)
	}
	result, err := next.Resolve(context.Background(), record.ID)
	if err != nil || !strings.Contains(result, "Reference") {
		t.Fatal(result, err)
	}
	if _, err = New(t.TempDir(), nil).Resolve(context.Background(), record.ID); err == nil {
		t.Fatal("foreign source resolved")
	}
	if err = next.Delete(record.ID); err != nil {
		t.Fatal(err)
	}
	if _, err = next.Resolve(context.Background(), record.ID); err == nil {
		t.Fatal("deleted function resolved")
	}
	list, err = New(home, nil).List()
	if err != nil || len(list) != 0 {
		t.Fatal(list, err)
	}
}

type transportFunc func(*http.Request) (*http.Response, error)

func (f transportFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestURLDownloadedOnceAndBadInputsRejected(t *testing.T) {
	calls := 0
	data := picture(t)
	client := &http.Client{Transport: transportFunc(func(r *http.Request) (*http.Response, error) {
		calls++
		return &http.Response{StatusCode: 200, Body: io.NopCloser(bytes.NewReader(data)), Header: http.Header{}}, nil
	})}
	s := New(t.TempDir(), client)
	record, err := s.Add(context.Background(), Input{Name: "Remote", Description: "Design", URL: "https://example.com/image.png"}, nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.Resolve(context.Background(), record.ID); err != nil {
		t.Fatal(err)
	}
	if calls != 1 {
		t.Fatal("image downloaded again", calls)
	}
	for _, input := range []Input{{Name: "Bad", URL: "file:///etc/passwd"}, {Name: "Bad", URL: "http://localhost/a"}, {Name: "Bad", URL: "https://user:password@example.com/a"}} {
		if _, err = s.Add(context.Background(), input, nil); err == nil {
			t.Fatal(input)
		}
	}
	if _, err = s.Add(context.Background(), Input{Name: "HTML"}, []byte("<html>not image</html>")); err == nil {
		t.Fatal("non-image accepted")
	}
	if _, err = s.Add(context.Background(), Input{Name: "Too big"}, make([]byte, MaxBytes+1)); err == nil {
		t.Fatal("large file accepted")
	}
	if _, err = s.Resolve(context.Background(), "../other"); err == nil {
		t.Fatal("traversal accepted")
	}
}
func TestPublicAddressesOnly(t *testing.T) {
	for _, ip := range []string{"127.0.0.1", "10.0.0.1", "169.254.169.254", "192.168.1.1", "::1", "fc00::1", "::ffff:127.0.0.1", "100.64.0.1", "64:ff9b::a00:1"} {
		if publicIP(ip) {
			t.Fatal(ip)
		}
	}
	if !publicIP("8.8.8.8") {
		t.Fatal("public IP rejected")
	}
}

func TestImageHTTPUploadReadDeleteAndValidation(t *testing.T) {
	s := New(t.TempDir(), nil)
	mux := http.NewServeMux()
	s.Register(mux)
	payload := `{"name":"Test","description":"Layout","data":"` + base64.StdEncoding.EncodeToString(picture(t)) + `"}`
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/agent/images", strings.NewReader(payload)))
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	var response struct {
		Source Record `json:"source"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil {
		t.Fatal(err)
	}
	w = httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest("GET", "/api/agent/images/content?id="+response.Source.ID, nil))
	if w.Code != 200 || w.Header().Get("Content-Type") != "image/png" {
		t.Fatal(w.Code, w.Header())
	}
	w = httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/agent/images/rename", strings.NewReader(`{"id":"`+response.Source.ID+`","name":"Renamed"}`)))
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil || response.Source.Name != "Renamed" {
		t.Fatal(response.Source.Name, err)
	}
	for _, body := range []string{`{"name":"forged","email":"foreign@example.com"}`, `{"name":"bad","data":"%%"}`, `{"name":"bad","url":"file:///etc/passwd"}`} {
		w = httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/agent/images", strings.NewReader(body)))
		if w.Code != 400 {
			t.Fatal(w.Code, w.Body)
		}
	}
	w = httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/agent/images/delete", strings.NewReader(`{"id":"`+response.Source.ID+`"}`)))
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	w = httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest("GET", "/api/agent/images/content?id="+response.Source.ID, nil))
	if w.Code != 404 {
		t.Fatal(w.Code)
	}
}

func TestDuplicateContentReusesExistingIDAfterRestart(t *testing.T) {
	home := t.TempDir()
	s := New(home, nil)
	data := picture(t)
	first, err := s.Add(context.Background(), Input{Name: "First"}, data)
	if err != nil {
		t.Fatal(err)
	}
	second, err := New(home, nil).Add(context.Background(), Input{Name: "Other filename"}, data)
	if err != nil {
		t.Fatal(err)
	}
	if second.ID != first.ID || second.Name != first.Name {
		t.Fatal("duplicate created or original renamed", first, second)
	}
	list, err := s.List()
	if err != nil || len(list) != 1 {
		t.Fatal(list, err)
	}
	// Разные изображения с одинаковым названием сохраняются раздельно.
	different := image.NewRGBA(image.Rect(0, 0, 2, 2))
	different.Pix[0] = 255
	different.Pix[3] = 255
	var encoded bytes.Buffer
	if err = png.Encode(&encoded, different); err != nil {
		t.Fatal(err)
	}
	third, err := s.Add(context.Background(), Input{Name: "First"}, encoded.Bytes())
	if err != nil || third.ID == first.ID {
		t.Fatal(third, err)
	}
	// Старый каталог без SHA-256 тоже защищён от дублей.
	records, err := s.List()
	if err != nil {
		t.Fatal(err)
	}
	for i := range records {
		records[i].SHA256 = ""
	}
	catalog, _ := json.Marshal(records)
	if err = os.WriteFile(filepath.Join(home, "images.json"), catalog, 0600); err != nil {
		t.Fatal(err)
	}
	legacy, err := New(home, nil).Add(context.Background(), Input{Name: "Legacy"}, data)
	if err != nil || legacy.ID != first.ID {
		t.Fatal(legacy, err)
	}
}

func TestWebPAndRenamePersistWithoutReplacingFile(t *testing.T) {
	home := t.TempDir()
	s := New(home, nil)
	data, err := base64.StdEncoding.DecodeString("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA")
	if err != nil {
		t.Fatal(err)
	}
	record, err := s.Add(context.Background(), Input{Name: "WebP"}, data)
	if err != nil {
		t.Fatal(err)
	}
	if record.Mime != "image/webp" || filepath.Ext(record.File) != ".webp" {
		t.Fatal(record)
	}
	if contentType := http.DetectContentType(data); contentType != "image/webp" {
		t.Fatal("WebP content type", contentType)
	}
	renamed, err := New(home, nil).Rename(record.ID, "  New name  ")
	if err != nil {
		t.Fatal(err)
	}
	if renamed.Name != "New name" || renamed.ID != record.ID || renamed.File != record.File {
		t.Fatal(renamed, record)
	}
	content, err := s.Content(record.ID)
	if err != nil || !bytes.Equal(content, data) {
		t.Fatal("rename changed image content", err)
	}
	resolved, err := New(home, nil).Resolve(context.Background(), record.ID)
	if err != nil || !strings.Contains(resolved, "New name") {
		t.Fatal(resolved, err)
	}
	if _, err = s.Rename(record.ID, " "); err == nil {
		t.Fatal("empty name accepted")
	}
	if _, err = s.Rename("image_00000000000000000000000000000000", "Missing"); err == nil {
		t.Fatal("unknown image renamed")
	}
}

func TestFiftyMiBImageLimitAndLargerHTTPBody(t *testing.T) {
	s := New(t.TempDir(), nil)
	// PNG-декодер допускает данные после IEND: проверяем размер файла без большого растра.
	data := make([]byte, 50<<20)
	copy(data, picture(t))
	record, err := s.Add(context.Background(), Input{Name: "50 MiB"}, data)
	if err != nil || record.Size != 50<<20 {
		t.Fatal("50 MiB rejected", err)
	}
	if _, err = s.Add(context.Background(), Input{Name: "Over limit"}, make([]byte, (50<<20)+1)); err == nil {
		t.Fatal("over 50 MiB accepted")
	}
	// Base64 для 11 MiB больше старого HTTP-лимита 14 MiB.
	payload := `{"name":"11 MiB","data":"` + base64.StdEncoding.EncodeToString(data[:11<<20]) + `"}`
	mux := http.NewServeMux()
	s.Register(mux)
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/agent/images", strings.NewReader(payload)))
	if w.Code != 200 {
		t.Fatal("expanded JSON upload rejected", w.Code, w.Body.String())
	}
}

func TestDeleteRollsBackFileCatalogAndFunctionOnFailure(t *testing.T) {
	s := New(t.TempDir(), nil)
	data := picture(t)
	record, err := s.Add(context.Background(), Input{Name: "Keep on failure"}, data)
	if err != nil {
		t.Fatal(err)
	}
	s.removeFile = func(*os.Root, string) error { return errors.New("simulated unlink failure") }
	if err = s.Delete(record.ID); err == nil {
		t.Fatal("delete unexpectedly succeeded")
	}
	list, err := s.List()
	if err != nil || len(list) != 1 || list[0].ID != record.ID {
		t.Fatal(list, err)
	}
	got, err := s.Content(record.ID)
	if err != nil || !bytes.Equal(got, data) {
		t.Fatal("file lost after rollback", err)
	}
	if _, err = s.Resolve(context.Background(), record.ID); err != nil {
		t.Fatal("function lost", err)
	}
	s.removeFile = func(root *os.Root, name string) error { return root.Remove(name) }
	if err = s.Delete(record.ID); err != nil {
		t.Fatal(err)
	}
	if _, err = os.Stat(filepath.Join(s.home, record.File)); !os.IsNotExist(err) {
		t.Fatal("file still exists", err)
	}
	list, err = New(s.home, nil).List()
	if err != nil || len(list) != 0 {
		t.Fatal(list, err)
	}
}

func TestDeleteRecoveryCompletesOrRollsBackInterruptedOperation(t *testing.T) {
	for _, committed := range []bool{false, true} {
		t.Run(fmt.Sprint(committed), func(t *testing.T) {
			s := New(t.TempDir(), nil)
			record, err := s.Add(context.Background(), Input{Name: "Recover"}, picture(t))
			if err != nil {
				t.Fatal(err)
			}
			if err = os.Rename(filepath.Join(s.home, record.File), filepath.Join(s.home, ".deleting-"+record.File)); err != nil {
				t.Fatal(err)
			}
			if committed {
				if err = os.WriteFile(filepath.Join(s.home, "images.json"), []byte("[]"), 0600); err != nil {
					t.Fatal(err)
				}
			}
			list, err := New(s.home, nil).List()
			if err != nil {
				t.Fatal(err)
			}
			if committed {
				if len(list) != 0 {
					t.Fatal(list)
				}
			} else {
				if len(list) != 1 {
					t.Fatal(list)
				}
				if _, err = os.Stat(filepath.Join(s.home, record.File)); err != nil {
					t.Fatal(err)
				}
			}
			if _, err = os.Stat(filepath.Join(s.home, ".deleting-"+record.File)); !os.IsNotExist(err) {
				t.Fatal("unfinished transaction remains", err)
			}
		})
	}
}

func TestVideoCatalogRoundTrip(t *testing.T) {
	for _, tc := range []struct {
		name, mime string
		data       []byte
	}{
		{"clip.mp4", "video/mp4", []byte("\x00\x00\x00\x18ftypmp42video")},
		{"clip.webm", "video/webm", []byte("\x1a\x45\xdf\xa3video")},
	} {
		t.Run(tc.name, func(t *testing.T) {
			store := New(t.TempDir(), nil)
			record, err := store.Add(context.Background(), Input{Name: tc.name}, tc.data)
			if err != nil {
				t.Fatal(err)
			}
			if record.Mime != tc.mime {
				t.Fatalf("mime: %s", record.Mime)
			}
			records, err := store.List()
			if err != nil || len(records) != 1 {
				t.Fatalf("list: %v %v", records, err)
			}
			data, err := store.Content(record.ID)
			if err != nil || !bytes.Equal(data, tc.data) {
				t.Fatalf("content: %v", err)
			}
			if err := store.Delete(record.ID); err != nil {
				t.Fatal(err)
			}
		})
	}
}
