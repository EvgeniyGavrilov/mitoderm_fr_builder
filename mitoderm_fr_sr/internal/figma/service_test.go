package figma

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type fakeProvider struct {
	email                   string
	identityErr, errorCheck error
	checked                 Target
	logins                  int
}

func (p *fakeProvider) Login(context.Context) (string, error) {
	p.logins++
	return "https://www.figma.com/oauth?state=test", nil
}
func (p *fakeProvider) Email(context.Context) (string, error) { return p.email, p.identityErr }
func (p *fakeProvider) Check(_ context.Context, target Target) error {
	p.checked = target
	return p.errorCheck
}
func TestSessionAndAccess(t *testing.T) {
	p := &fakeProvider{identityErr: ErrPending}
	s := New(p)
	mux := http.NewServeMux()
	s.Register(mux)
	request := func(method, path, body string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest(method, "/api/agent/figma/session"+path, strings.NewReader(body)))
		return w
	}
	if w := request("POST", "/check", `{"url":"https://www.figma.com/design/abc/Test?node-id=1-2"}`); w.Code != 409 {
		t.Fatal(w.Code)
	}
	if w := request("POST", "/login", "{}"); w.Code != 200 || !strings.Contains(w.Body.String(), "authUrl") {
		t.Fatal(w.Code, w.Body)
	}
	if w := request("GET", "", ""); w.Code != 200 || !strings.Contains(w.Body.String(), "connecting") {
		t.Fatal(w.Code, w.Body)
	}
	p.email = "me@example.com"
	p.identityErr = nil
	if w := request("GET", "", ""); w.Code != 200 || !strings.Contains(w.Body.String(), p.email) {
		t.Fatal(w.Code, w.Body)
	}
	if w := request("POST", "/check", `{"url":"https://evil.test/design/abc/Test"}`); w.Code != 400 {
		t.Fatal(w.Code)
	}
	if w := request("POST", "/check", `{"url":"https://www.figma.com/design/abc/Test?node-id=1-2"}`); w.Code != 200 || !strings.Contains(w.Body.String(), `"accessible":true`) {
		t.Fatal(w.Code, w.Body)
	}
	if p.checked.FileKey != "abc" || p.checked.NodeID != "1:2" {
		t.Fatal(p.checked)
	}
	p.errorCheck = errors.New("permission or rate limit")
	if w := request("POST", "/check", `{"url":"https://www.figma.com/design/def/Test"}`); w.Code != 502 || strings.Contains(w.Body.String(), `"accessible":true`) {
		t.Fatal(w.Code, w.Body)
	}
	p.identityErr = errors.New("whoami failed")
	if w := request("POST", "/check", `{"url":"https://www.figma.com/design/abc/Test"}`); w.Code != 502 {
		t.Fatal(w.Code, w.Body)
	}
}
func TestParseTarget(t *testing.T) {
	for _, url := range []string{"http://figma.com/design/abc", "https://figma.com.evil.test/design/abc", "https://u:p@figma.com/design/abc", "https://figma.com/files/project/123", "https://figma.com/design/abc?node-id=bad"} {
		if _, err := ParseTarget(url); err == nil {
			t.Fatal(url)
		}
	}
	target, err := ParseTarget("https://www.figma.com/design/abc/Name")
	if err != nil || target.NodeID != "" {
		t.Fatal(target, err)
	}
}

// Для REST с уже заданным PAT браузерный этап не нужен; общий сценарий остается тем же.
type directProvider struct{ fakeProvider }

func (p *directProvider) Login(context.Context) (string, error) { return "", nil }
func TestProviderWithoutBrowser(t *testing.T) {
	p := &directProvider{fakeProvider: fakeProvider{email: "rest@example.com"}}
	mux := http.NewServeMux()
	New(p).Register(mux)
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/agent/figma/session/login", strings.NewReader("{}")))
	if w.Code != 200 || !strings.Contains(w.Body.String(), "rest@example.com") || strings.Contains(w.Body.String(), "authUrl") {
		t.Fatal(w.Code, w.Body)
	}
}
