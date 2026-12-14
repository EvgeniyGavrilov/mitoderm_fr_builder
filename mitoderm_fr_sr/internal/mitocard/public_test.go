package mitocard

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestPublicHandlerAcceptsSiteAndRejectsForeignOrigins(t *testing.T) {
	for _, tc := range []struct {
		origin, contentType, fetchSite string
		status                         int
	}{
		{"https://mitoderm.example", "application/json", "same-origin", 200},
		{"https://preview.vercel.app", "application/json; charset=utf-8", "same-origin", 403},
		{"https://other.example", "application/json", "cross-site", 403},
		{"null", "application/json", "", 403},
		{"", "application/json", "", 200},
		{"https://mitoderm.example", "text/plain", "same-origin", 415},
		{"https://mitoderm.example", "application/json-invalid", "same-origin", 415},
	} {
		r := httptest.NewRequest("POST", "https://mitoderm.example/api/mitocard", strings.NewReader(`{"companyWebsite":"bot"}`))
		r.Header.Set("Origin", tc.origin)
		r.Header.Set("Content-Type", tc.contentType)
		r.Header.Set("Sec-Fetch-Site", tc.fetchSite)
		w := httptest.NewRecorder()
		PublicHandler(NewHandler(func(context.Context, Application) error { t.Fatal("honeypot sent email"); return nil })).ServeHTTP(w, r)
		if w.Code != tc.status {
			t.Fatalf("%+v: got %d: %s", tc, w.Code, w.Body.String())
		}
	}
	// A preview deployment accepts its own origin without hardcoding its hostname.
	r := httptest.NewRequest("POST", "https://preview.vercel.app/api/mitocard", strings.NewReader(`{"companyWebsite":"bot"}`))
	r.Header.Set("Origin", "https://preview.vercel.app")
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	PublicHandler(NewHandler(nil)).ServeHTTP(w, r)
	if w.Code != http.StatusOK {
		t.Fatal(w.Code)
	}
}
