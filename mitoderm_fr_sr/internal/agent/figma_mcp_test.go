package agent

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// Настоящий транспорт JSON-RPC с fake-процессом: модель и живые credentials не используются.
func TestFigmaMCPFlow(t *testing.T) {
	t.Setenv("MITODERM_TEST_CODEX", "1")
	executable, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	binary := filepath.Join(t.TempDir(), "codex")
	if err = os.WriteFile(binary, []byte("#!/bin/sh\nexec '"+strings.ReplaceAll(executable, "'", "'\\''")+"' -test.run=^TestFakeCodexProcess$ \"$@\"\n"), 0700); err != nil {
		t.Fatal(err)
	}
	s := New(t.TempDir(), binary)
	s.home = t.TempDir()
	defer s.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err = s.login(ctx); err != nil {
		t.Fatal(err)
	}
	if err = s.readAccount(ctx); err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	s.Register(mux)
	call := func(method, path, body string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest(method, "/api/agent/figma/session"+path, strings.NewReader(body)))
		return w
	}
	if w := call("POST", "/login", "{}"); w.Code != 200 || !strings.Contains(w.Body.String(), "authUrl") {
		t.Fatal(w.Code, w.Body)
	}
	if w := call("GET", "", ""); w.Code != 200 || !strings.Contains(w.Body.String(), "figma@example.com") {
		t.Fatal(w.Code, w.Body)
	}
	for _, tc := range []struct {
		key  string
		code int
	}{{"abc", 200}, {"denied", 502}} {
		if w := call("POST", "/check", `{"url":"https://www.figma.com/design/`+tc.key+`/Test?node-id=1-2"}`); w.Code != tc.code {
			t.Fatal(w.Code, w.Body)
		}
	}
	if !strings.Contains(strings.Join(s.client.cmd.Args, " "), "figma_preview") {
		t.Fatal("missing isolated MCP configuration")
	}
}
func TestFigmaWhoamiShapes(t *testing.T) {
	for _, text := range []string{`{"email":"one@example.com"}`, "```json\n{\"email\":\"one@example.com\"}\n```"} {
		var result figmaToolResult
		result.Content = append(result.Content, struct {
			Text string `json:"text"`
		}{text})
		if email, err := figmaEmail(result); err != nil || email != "one@example.com" {
			t.Fatal(email, err)
		}
	}
	if _, err := figmaEmail(figmaToolResult{}); err == nil {
		t.Fatal("missing identity accepted")
	}
}

// Реальный Figma MCP возвращает email внутри whoami, а не в корне результата.
func TestFigmaWhoamiNestedIdentity(t *testing.T) {
	for _, raw := range []string{`{"whoami":{"email":"me@example.com","plans":[]},"instructions":"context"}`, `{"email":"legacy@example.com"}`} {
		for _, structured := range []bool{true, false} {
			result := figmaToolResult{}
			if structured {
				result.Structured = []byte(raw)
			} else {
				result.Content = append(result.Content, struct {
					Text string `json:"text"`
				}{raw})
			}
			email, err := figmaEmail(result)
			if err != nil || email == "" {
				t.Fatalf("nested=%t: %s %v", structured, email, err)
			}
		}
	}
}
