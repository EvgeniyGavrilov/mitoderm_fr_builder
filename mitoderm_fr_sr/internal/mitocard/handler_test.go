package mitocard

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func validApplication() Application {
	return Application{FirstName: "Анна", LastName: "Коэн", Phone: "+972501234567", Email: "anna@example.com", Birth: "1990-01-02", Clinic: "Clinic", Social: "https://example.com/clinic", Address: "Tel Aviv, Dizengoff 1", Consent: true, Marketing: true}
}

func request(handler http.Handler, application Application) *httptest.ResponseRecorder {
	body, _ := json.Marshal(application)
	req := httptest.NewRequest(http.MethodPost, "/api/mitocard/application", strings.NewReader(string(body)))
	req.RemoteAddr = "127.0.0.1:12345"
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, req)
	return response
}

func TestApplicationDelivered(t *testing.T) {
	var delivered Application
	handler := NewHandler(func(_ context.Context, application Application) error {
		delivered = application
		return nil
	})
	application := validApplication()
	application.FirstName = "  Анна  "
	response := request(handler, application)
	if response.Code != http.StatusOK {
		t.Fatalf("status %d: %s", response.Code, response.Body)
	}
	if delivered.FirstName != "Анна" || delivered.Email != "anna@example.com" || !delivered.Consent || !delivered.Marketing {
		t.Fatalf("delivered application: %+v", delivered)
	}
}

func TestApplicationValidation(t *testing.T) {
	called := false
	handler := NewHandler(func(context.Context, Application) error { called = true; return nil })
	for _, test := range []struct {
		name   string
		mutate func(*Application)
	}{
		{"missing name", func(application *Application) { application.FirstName = "" }},
		{"invalid email", func(application *Application) { application.Email = "not-an-email" }},
		{"invalid birth", func(application *Application) { application.Birth = "tomorrow" }},
		{"invalid social", func(application *Application) { application.Social = "javascript:alert(1)" }},
		{"missing consent", func(application *Application) { application.Consent = false }},
		{"header injection", func(application *Application) { application.FirstName = "Anna\r\nBcc: victim@example.com" }},
	} {
		t.Run(test.name, func(t *testing.T) {
			application := validApplication()
			test.mutate(&application)
			if response := request(handler, application); response.Code != http.StatusBadRequest {
				t.Fatalf("status %d: %s", response.Code, response.Body)
			}
		})
	}
	if called {
		t.Fatal("invalid application reached SMTP")
	}
}

func TestHoneypotReturnsSuccessWithoutSending(t *testing.T) {
	called := false
	handler := NewHandler(func(context.Context, Application) error { called = true; return nil })
	application := Application{CompanyWebsite: "https://spam.example"}
	if response := request(handler, application); response.Code != http.StatusOK || called {
		t.Fatalf("response %d, SMTP called %t", response.Code, called)
	}
}

func TestDeliveryFailureAndRateLimit(t *testing.T) {
	calls := 0
	handler := NewHandler(func(context.Context, Application) error { calls++; return errors.New("smtp details must stay private") })
	for index := 0; index < 6; index++ {
		response := request(handler, validApplication())
		want := http.StatusServiceUnavailable
		if index == 5 {
			want = http.StatusTooManyRequests
		}
		if response.Code != want {
			t.Fatalf("request %d: status %d, want %d", index+1, response.Code, want)
		}
		if strings.Contains(response.Body.String(), "smtp details") {
			t.Fatal("SMTP error leaked")
		}
	}
	if calls != 5 {
		t.Fatalf("SMTP calls = %d", calls)
	}
}

func TestRejectsMalformedJSONAndOtherMethods(t *testing.T) {
	handler := NewHandler(nil)
	req := httptest.NewRequest(http.MethodPost, "/api/mitocard/application", strings.NewReader(`{"firstName":`))
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, req)
	if response.Code != http.StatusBadRequest {
		t.Fatal(response.Code)
	}
	response = httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/api/mitocard/application", nil))
	if response.Code != http.StatusMethodNotAllowed {
		t.Fatal(response.Code)
	}
}
