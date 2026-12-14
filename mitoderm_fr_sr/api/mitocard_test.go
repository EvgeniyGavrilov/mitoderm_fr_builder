package handler

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestVercelEntryPointExposesFormWithoutEditor(t *testing.T) {
	r := httptest.NewRequest("POST", "https://site.vercel.app/api/mitocard", strings.NewReader(`{"companyWebsite":"bot"}`))
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("Origin", "https://site.vercel.app")
	w := httptest.NewRecorder()
	Handler(w, r)
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"ok":true`) {
		t.Fatal(w.Code, w.Body.String())
	}
	w = httptest.NewRecorder()
	Handler(w, httptest.NewRequest("GET", "https://site.vercel.app/api/mitocard", nil))
	if w.Code != http.StatusMethodNotAllowed {
		t.Fatal(w.Code)
	}
}

func TestClientIPIsTakenOnlyFromVercelTrustedHeader(t *testing.T) {
	previous := application
	t.Cleanup(func() { application = previous })
	for _, tc := range []struct{ platform, header, expected string }{
		{"1", "203.0.113.7", "203.0.113.7"},
		{"", "203.0.113.7", "127.0.0.1:1234"},
		{"1", "not-an-ip", "127.0.0.1:1234"},
	} {
		t.Setenv("VERCEL", tc.platform)
		application = http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
			if r.RemoteAddr != tc.expected {
				t.Fatal(r.RemoteAddr)
			}
		})
		r := httptest.NewRequest("GET", "https://site.vercel.app/api/mitocard", nil)
		r.RemoteAddr = "127.0.0.1:1234"
		r.Header.Set("X-Vercel-Forwarded-For", tc.header)
		Handler(httptest.NewRecorder(), r)
	}
}
