package workspaceproxy

import (
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func digest(s string) string { value := sha256.Sum256([]byte(s)); return hex.EncodeToString(value[:]) }

func TestPrivateWorkspace(t *testing.T) {
	calls := 0
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if r.Header.Get("X-Workspace-Origin") != "" || strings.Contains(r.Header.Get("Cookie"), "workspace") {
			t.Error("proxy credential leaked upstream")
		}
		if r.Header.Get("Origin") != "http://"+r.Host {
			t.Error("untrusted origin forwarded to loopback")
		}
		if r.Header.Get("Authorization") != "Bearer editor-jwt" {
			t.Error("editor JWT lost")
		}
		w.WriteHeader(204)
	}))
	defer upstream.Close()
	handler, err := New(Config{Upstream: upstream.URL, PublicOrigin: "https://workspace.example", AccessHash: digest("access"), OriginHash: digest("origin")})
	if err != nil {
		t.Fatal(err)
	}
	request := func(method, path, origin, cookie, body string, cloudfront bool) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "https://workspace.example"+path, strings.NewReader(body))
		if cloudfront {
			r.Header.Set("X-Workspace-Origin", "origin")
		}
		if cookie != "" {
			r.AddCookie(&http.Cookie{Name: cookieName, Value: cookie})
		}
		r.Header.Set("Origin", origin)
		r.Header.Set("Authorization", "Bearer editor-jwt")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w
	}
	if w := request("GET", "/src/main.tsx", "", "", "", false); w.Code != 403 {
		t.Fatal(w.Code)
	}
	if w := request("GET", "/src/main.tsx", "", "", "", true); w.Code != 401 {
		t.Fatal(w.Code)
	}
	if w := request("POST", "/__workspace/login", "https://evil.example", "", `{"token":"access"}`, true); w.Code != 403 {
		t.Fatal(w.Code)
	}
	if w := request("POST", "/__workspace/login", "https://workspace.example", "", `{"token":"bad"}`, true); w.Code != 401 {
		t.Fatal(w.Code)
	}
	login := request("POST", "/__workspace/login", "https://workspace.example", "", `{"token":"access"}`, true)
	if login.Code != 204 {
		t.Fatal(login.Code)
	}
	cookies := login.Result().Cookies()
	if len(cookies) != 1 || !cookies[0].Secure || !cookies[0].HttpOnly || cookies[0].SameSite != http.SameSiteStrictMode {
		t.Fatal("unsafe session cookie")
	}
	if w := request("PATCH", "/ui-builder/translations", "https://evil.example", "access", "{}", true); w.Code != 403 {
		t.Fatal(w.Code)
	}
	if w := request("PATCH", "/ui-builder/translations", "https://workspace.example", "access", "{}", true); w.Code != 204 {
		t.Fatal(w.Code, w.Body.String())
	}
	if calls != 1 {
		t.Fatalf("unauthorized requests reached upstream: %d", calls)
	}
}

func TestRejectsInvalidConfiguration(t *testing.T) {
	if _, err := New(Config{}); err == nil {
		t.Fatal("accepted missing private-access settings")
	}
}
