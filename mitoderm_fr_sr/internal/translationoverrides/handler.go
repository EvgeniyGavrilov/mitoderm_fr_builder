package translationoverrides

import (
	"bytes"
	"crypto/rand"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"reflect"
	"strings"
	"sync"
)

const (
	targetPath  = "public/translation-overrides.json"
	maxRequest  = 2 * 1024 * 1024
	maxDocument = 64 * 1024 * 1024
	maxEntries  = 20000
	maxText     = 50000
)

var supportedLanguages = map[string]bool{"en": true, "ru": true, "he": true}
var documentsMu sync.Mutex

type document struct {
	Format  int                          `json:"format"`
	Entries map[string]map[string]string `json:"entries"`
}

type saveRequest struct {
	ID          string            `json:"id"`
	Expected    json.RawMessage   `json:"expected"`
	Translation map[string]string `json:"translation"`
}

type Handler struct {
	frontend string
}

func NewHandler(frontend string) *Handler { return &Handler{frontend: frontend} }

func emptyDocument() document {
	return document{Format: 1, Entries: map[string]map[string]string{}}
}

func validID(id string) bool {
	var parts []string
	return json.Unmarshal([]byte(id), &parts) == nil && len(parts) == 4
}

func validateEntry(entry map[string]string, complete bool) error {
	if len(entry) == 0 || complete && len(entry) != len(supportedLanguages) {
		return errors.New("invalid translations")
	}
	for lang, text := range entry {
		if !supportedLanguages[lang] || strings.TrimSpace(text) == "" || len(text) > maxText {
			return errors.New("invalid translation")
		}
	}
	if complete {
		for lang := range supportedLanguages {
			if _, ok := entry[lang]; !ok {
				return errors.New("missing translation")
			}
		}
	}
	return nil
}

func parseDocument(data []byte) (document, error) {
	var doc document
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&doc); err != nil {
		return doc, err
	}
	if err := decoder.Decode(&struct{}{}); err != io.EOF {
		return doc, errors.New("trailing JSON")
	}
	if doc.Format != 1 || doc.Entries == nil || len(doc.Entries) > maxEntries {
		return doc, errors.New("invalid document")
	}
	for id, entry := range doc.Entries {
		if !validID(id) || validateEntry(entry, false) != nil {
			return doc, errors.New("invalid document entry")
		}
	}
	return doc, nil
}

func readDocument(root *os.Root) (document, error) {
	file, err := root.Open(targetPath)
	if os.IsNotExist(err) {
		return emptyDocument(), nil
	}
	if err != nil {
		return document{}, err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, maxDocument+1))
	if err != nil || len(data) > maxDocument {
		return document{}, errors.New("translation document is too large or unreadable")
	}
	return parseDocument(data)
}

func writeDocument(root *os.Root, doc document) error {
	if err := root.Mkdir("public", 0755); err != nil && !os.IsExist(err) {
		return err
	}
	output, err := json.MarshalIndent(doc, "", "  ")
	if err != nil {
		return err
	}
	output = append(output, '\n')
	name := "public/.translations-" + rand.Text() + ".tmp"
	file, err := root.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
	if err != nil {
		return err
	}
	defer root.Remove(name)
	_, writeErr := file.Write(output)
	syncErr := file.Sync()
	closeErr := file.Close()
	if err := errors.Join(writeErr, syncErr, closeErr); err != nil {
		return err
	}
	return root.Rename(name, targetPath)
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func problem(w http.ResponseWriter, status int, code string) {
	writeJSON(w, status, map[string]any{"error": map[string]string{"code": code}})
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if r.Method != http.MethodPatch {
		w.Header().Set("Allow", http.MethodPatch)
		problem(w, http.StatusMethodNotAllowed, "method_not_allowed")
		return
	}
	var req saveRequest
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxRequest))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&req); err != nil || decoder.Decode(&struct{}{}) != io.EOF {
		problem(w, http.StatusBadRequest, "invalid_request")
		return
	}
	if !validID(req.ID) || req.Expected == nil || validateEntry(req.Translation, true) != nil {
		problem(w, http.StatusUnprocessableEntity, "invalid_translation")
		return
	}
	var expected map[string]string
	if err := json.Unmarshal(req.Expected, &expected); err != nil || expected != nil && validateEntry(expected, false) != nil {
		problem(w, http.StatusBadRequest, "invalid_expected")
		return
	}

	documentsMu.Lock()
	defer documentsMu.Unlock()
	root, err := os.OpenRoot(h.frontend)
	if err != nil {
		problem(w, http.StatusInternalServerError, "storage_unavailable")
		return
	}
	defer root.Close()
	doc, err := readDocument(root)
	if err != nil {
		problem(w, http.StatusInternalServerError, "invalid_stored_document")
		return
	}
	current := doc.Entries[req.ID]
	if !reflect.DeepEqual(current, expected) {
		problem(w, http.StatusConflict, "revision_conflict")
		return
	}
	doc.Entries[req.ID] = req.Translation
	if len(doc.Entries) > maxEntries {
		problem(w, http.StatusRequestEntityTooLarge, "document_too_large")
		return
	}
	if err := r.Context().Err(); err != nil {
		problem(w, http.StatusRequestTimeout, "request_cancelled")
		return
	}
	if err := writeDocument(root, doc); err != nil {
		problem(w, http.StatusInternalServerError, "save_failed")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"document": doc})
}
