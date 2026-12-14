package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestMitoCardRouteIsPublicButLimitedToApplicationOrigin(t *testing.T) {
	t.Setenv("MITOCARD_SMTP_HOST", "smtp.gmail.com")
	t.Setenv("MITOCARD_SMTP_PORT", "587")
	t.Setenv("MITOCARD_SMTP_USERNAME", "Ilonashpektor@gmail.com")
	t.Setenv("MITOCARD_SMTP_PASSWORD", "app-password")
	t.Setenv("MITOCARD_FORM_RECIPIENT", "Ilonashpektor@gmail.com")
	mux := http.NewServeMux()
	registerMitoCard(mux)
	request := func(origin string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, "http://localhost:8080/api/mitocard/application", strings.NewReader(`{"companyWebsite":"bot"}`))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Origin", origin)
		response := httptest.NewRecorder()
		mux.ServeHTTP(response, req)
		return response
	}
	if response := request("http://localhost:5173"); response.Code != http.StatusOK {
		t.Fatalf("public application rejected: %d %s", response.Code, response.Body)
	}
	if response := request("https://external.example"); response.Code != http.StatusForbidden {
		t.Fatalf("cross-site application accepted: %d", response.Code)
	}
}
