package videoassets

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"strconv"
	"strings"
)

// NewHandler exposes a private service API. The application backend supplies
// service authentication; end-user tokens and provider secrets are not forwarded.
func NewHandler(service *Service, token string) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /v1/assets", func(w http.ResponseWriter, r *http.Request) {
		revision, err := service.Upload(r.Context(), r.Body)
		if err != nil {
			code := 500
			if errors.Is(err, ErrMedia) {
				code = 415
			}
			if errors.Is(err, ErrTooLarge) {
				code = 413
			}
			http.Error(w, http.StatusText(code), code)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(201)
		_ = json.NewEncoder(w).Encode(revision)
	})
	mux.HandleFunc("GET /v1/assets/{asset}/revisions/{revision}", func(w http.ResponseWriter, r *http.Request) {
		revision, err := service.Catalog.Get(r.Context(), r.PathValue("asset"), r.PathValue("revision"))
		if err != nil {
			respondError(w, err)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(revision)
	})
	mux.HandleFunc("GET /v1/assets/{asset}/revisions/{revision}/original", func(w http.ResponseWriter, r *http.Request) {
		revision, err := service.Catalog.Get(r.Context(), r.PathValue("asset"), r.PathValue("revision"))
		if err != nil {
			respondError(w, err)
			return
		}
		etag := `"` + revision.SHA256 + `"`
		w.Header().Set("ETag", etag)
		w.Header().Set("Accept-Ranges", "bytes")
		w.Header().Set("Content-Type", revision.ContentType)
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "private, max-age=3600")
		if r.Header.Get("If-None-Match") == etag {
			w.WriteHeader(304)
			return
		}
		start, length, status := int64(0), revision.Bytes, 200
		byteRange := r.Header.Get("Range")
		if match := r.Header.Get("If-Range"); match != "" && match != etag {
			byteRange = ""
		}
		if byteRange != "" {
			start, length, err = parseRange(byteRange, revision.Bytes)
			if err != nil {
				w.Header().Set("Content-Range", fmt.Sprintf("bytes */%d", revision.Bytes))
				http.Error(w, "invalid byte range", 416)
				return
			}
			status = 206
			w.Header().Set("Content-Range", fmt.Sprintf("bytes %d-%d/%d", start, start+length-1, revision.Bytes))
		}
		input, err := service.Objects.OpenRange(r.Context(), revision.OriginalKey, start, length)
		if err != nil {
			respondError(w, err)
			return
		}
		defer input.Close()
		w.Header().Set("Content-Length", strconv.FormatInt(length, 10))
		w.WriteHeader(status)
		if r.Method != http.MethodHead {
			_, _ = io.CopyN(w, input, length)
		}
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/healthz" && (r.Method == "GET" || r.Method == "HEAD") {
			w.WriteHeader(200)
			return
		}
		if token == "" || subtle.ConstantTimeCompare([]byte(r.Header.Get("Authorization")), []byte("Bearer "+token)) != 1 {
			http.Error(w, "unauthorized", 401)
			return
		}
		mux.ServeHTTP(w, r)
	})
}
func respondError(w http.ResponseWriter, err error) {
	code := 500
	if errors.Is(err, os.ErrNotExist) {
		code = 404
	}
	http.Error(w, http.StatusText(code), code)
}
func parseRange(value string, size int64) (int64, int64, error) {
	bad := errors.New("invalid range")
	if !strings.HasPrefix(value, "bytes=") {
		return 0, 0, bad
	}
	parts := strings.Split(strings.TrimPrefix(value, "bytes="), "-")
	if len(parts) != 2 {
		return 0, 0, bad
	}
	if parts[0] == "" {
		length, err := strconv.ParseInt(parts[1], 10, 64)
		if err != nil || length <= 0 {
			return 0, 0, bad
		}
		if length > size {
			length = size
		}
		return size - length, length, nil
	}
	start, err := strconv.ParseInt(parts[0], 10, 64)
	if err != nil || start < 0 || start >= size {
		return 0, 0, bad
	}
	end := size - 1
	if parts[1] != "" {
		end, err = strconv.ParseInt(parts[1], 10, 64)
		if err != nil || end < start {
			return 0, 0, bad
		}
		if end >= size {
			end = size - 1
		}
	}
	return start, end - start + 1, nil
}
