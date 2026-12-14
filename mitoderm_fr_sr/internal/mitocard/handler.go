package mitocard

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"net/mail"
	"net/url"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

type Application struct {
	FirstName      string `json:"firstName"`
	LastName       string `json:"lastName"`
	Phone          string `json:"phone"`
	Email          string `json:"email"`
	Birth          string `json:"birth"`
	Clinic         string `json:"clinic"`
	Social         string `json:"social"`
	Address        string `json:"address"`
	Consent        bool   `json:"consent"`
	Marketing      bool   `json:"marketing"`
	CompanyWebsite string `json:"companyWebsite"`
}

type SendFunc func(context.Context, Application) error

type Handler struct {
	send   SendFunc
	mu     sync.Mutex
	starts map[string]time.Time
	calls  map[string]int
}

func NewHandler(send SendFunc) *Handler {
	return &Handler{send: send, starts: map[string]time.Time{}, calls: map[string]int{}}
}

func NewHandlerFromEnv() *Handler {
	sender, err := NewSMTPSenderFromEnv()
	if err != nil {
		return NewHandler(func(context.Context, Application) error { return err })
	}
	return NewHandler(sender.Send)
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method_not_allowed"})
		return
	}
	var application Application
	if err := h.decode(w, r, &application); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_request"})
		return
	}
	if application.CompanyWebsite != "" {
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
		return
	}
	if err := application.validate(); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if !h.allow(r.RemoteAddr, time.Now()) {
		writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "rate_limited"})
		return
	}
	if h.send == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "delivery_unavailable"})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
	defer cancel()
	if err := h.send(ctx, application); err != nil {
		log.Printf("MitoCard delivery failed: %v", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "delivery_unavailable"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) decode(w http.ResponseWriter, r *http.Request, application *Application) error {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16*1024))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(application); err != nil {
		return err
	}
	if err := decoder.Decode(&struct{}{}); err != io.EOF {
		return errors.New("invalid request")
	}
	return nil
}

func (h *Handler) allow(remote string, now time.Time) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	start, exists := h.starts[remote]
	if !exists || now.Sub(start) >= time.Minute {
		h.starts[remote] = now
		h.calls[remote] = 0
	}
	if h.calls[remote] >= 5 {
		return false
	}
	h.calls[remote]++
	return true
}

func (application *Application) validate() error {
	fields := []*string{&application.FirstName, &application.LastName, &application.Phone, &application.Email, &application.Birth, &application.Clinic, &application.Social, &application.Address, &application.CompanyWebsite}
	for _, field := range fields {
		*field = strings.TrimSpace(*field)
		if strings.ContainsAny(*field, "\x00\r\n") {
			return errors.New("invalid_characters")
		}
	}
	for name, value := range map[string]string{"first_name": application.FirstName, "last_name": application.LastName, "phone": application.Phone, "email": application.Email, "birth": application.Birth, "clinic": application.Clinic, "address": application.Address} {
		if value == "" {
			return errors.New(name + "_required")
		}
	}
	for name, limit := range map[string]int{"firstName": 100, "lastName": 100, "phone": 40, "email": 254, "clinic": 200, "social": 2048, "address": 500} {
		value := map[string]string{"firstName": application.FirstName, "lastName": application.LastName, "phone": application.Phone, "email": application.Email, "clinic": application.Clinic, "social": application.Social, "address": application.Address}[name]
		if utf8.RuneCountInString(value) > limit {
			return errors.New(name + "_too_long")
		}
	}
	if utf8.RuneCountInString(application.Phone) < 5 {
		return errors.New("invalid_phone")
	}
	address, err := mail.ParseAddress(application.Email)
	if err != nil || address.Name != "" || address.Address != application.Email {
		return errors.New("invalid_email")
	}
	birth, err := time.Parse("2006-01-02", application.Birth)
	if err != nil || birth.Year() < 1900 || birth.After(time.Now()) {
		return errors.New("invalid_birth")
	}
	if application.Social != "" {
		link, err := url.Parse(application.Social)
		if err != nil || link.Host == "" || link.User != nil || link.Scheme != "https" && link.Scheme != "http" {
			return errors.New("invalid_social")
		}
	}
	if !application.Consent {
		return errors.New("consent_required")
	}
	return nil
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
