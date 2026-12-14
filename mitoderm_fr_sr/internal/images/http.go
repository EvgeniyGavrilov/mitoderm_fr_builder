package images

import (
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
)

func decode(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, int64(base64.StdEncoding.EncodedLen(MaxBytes))+(64<<10))
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(dst); err != nil {
		return err
	}
	var extra any
	if err := decoder.Decode(&extra); err != io.EOF {
		return io.ErrUnexpectedEOF
	}
	return nil
}
func reply(w http.ResponseWriter, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	_ = json.NewEncoder(w).Encode(value)
}

// Register вызывается только в персональном Service за JWT middleware.
func (s *Store) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/agent/images", func(w http.ResponseWriter, r *http.Request) {
		records, err := s.List()
		if err != nil {
			http.Error(w, "Не удалось прочитать изображения", 500)
			return
		}
		reply(w, map[string]any{"sources": records})
	})
	mux.HandleFunc("POST /api/agent/images", func(w http.ResponseWriter, r *http.Request) {
		var input struct {
			Input
			Data string `json:"data"`
		}
		if err := decode(w, r, &input); err != nil {
			http.Error(w, "Неверные данные изображения", 400)
			return
		}
		if len(input.Data) > base64.StdEncoding.EncodedLen(MaxBytes) {
			http.Error(w, "Файл больше 50 МБ", 413)
			return
		}
		data, err := base64.StdEncoding.DecodeString(input.Data)
		if err != nil {
			http.Error(w, "Неверный файл", 400)
			return
		}
		record, err := s.Add(r.Context(), input.Input, data)
		if err != nil {
			http.Error(w, "Не удалось сохранить изображение. Проверьте файл PNG/JPEG/WebP/MP4/WebM до 50 МБ или публичную HTTPS-ссылку.", 400)
			return
		}
		reply(w, map[string]any{"source": record})
	})
	mux.HandleFunc("POST /api/agent/images/rename", func(w http.ResponseWriter, r *http.Request) {
		var input struct {
			ID   string `json:"id"`
			Name string `json:"name"`
		}
		if err := decode(w, r, &input); err != nil {
			http.Error(w, "Неверные данные изображения", 400)
			return
		}
		record, err := s.Rename(input.ID, input.Name)
		if err != nil {
			http.Error(w, "Не удалось переименовать изображение", 400)
			return
		}
		reply(w, map[string]any{"source": record})
	})
	mux.HandleFunc("POST /api/agent/images/delete", func(w http.ResponseWriter, r *http.Request) {
		var input struct {
			ID string `json:"id"`
		}
		if err := decode(w, r, &input); err != nil {
			http.Error(w, "Неверный ID", 400)
			return
		}
		if err := s.Delete(input.ID); err != nil {
			http.Error(w, "Не удалось удалить изображение", 400)
			return
		}
		reply(w, map[string]bool{"ok": true})
	})
	mux.HandleFunc("GET /api/agent/images/content", func(w http.ResponseWriter, r *http.Request) {
		data, err := s.Content(r.URL.Query().Get("id"))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		contentType := http.DetectContentType(data)
		if len(data) >= 4 && string(data[:4]) == "\x1a\x45\xdf\xa3" {
			contentType = "video/webm"
		}
		w.Header().Set("Content-Type", contentType)
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(data)
	})
}
