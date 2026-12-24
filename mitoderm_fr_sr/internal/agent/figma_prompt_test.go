package agent

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"mitoderm.local/service/internal/figma"
)

type promptFigma struct {
	reads atomic.Int32
	fail  bool
}

func (p *promptFigma) Login(context.Context) (string, error) { return "", nil }
func (p *promptFigma) Email(context.Context) (string, error) {
	if p.fail {
		return "", errors.New("identity unavailable")
	}
	return "one@example.com", nil
}
func (p *promptFigma) Check(context.Context, figma.Target) error { return nil }
func (p *promptFigma) Read(context.Context, figma.Target, figma.Options) (string, error) {
	p.reads.Add(1)
	if p.fail {
		return "", errors.New("failed")
	}
	return `{"get_metadata":{"content":[{"type":"text","text":"<frame/>"}]}}`, nil
}
func TestPrepareFigmaPrompt(t *testing.T) {
	p := &promptFigma{}
	s := New(t.TempDir(), "")
	s.home = t.TempDir()
	s.sources = figma.NewSources(s.home, p, figmaServer)
	record, err := s.sources.Add(context.Background(), figma.SourceInput{Name: "Card", Description: "Main design", URL: "https://www.figma.com/design/abc/Test?node-id=1-2", Options: figma.Options{Metadata: true}})
	if err != nil {
		t.Fatal(err)
	}
	result, err := s.prepareFigma(context.Background(), "Use ["+record.ID+"] twice ["+record.ID+"]")
	if err != nil {
		t.Fatal(err)
	}
	if p.reads.Load() != 1 || len(result.Files) != 1 {
		t.Fatal(p.reads.Load(), result)
	}
	data, err := os.ReadFile(result.Files[0].Path)
	if err != nil {
		t.Fatal(err)
	}
	for _, value := range []string{"Main design", "Figma MCP", "Card", "https://www.figma.com", "<frame/>"} {
		if !strings.Contains(string(data), value) {
			t.Fatalf("missing %s", value)
		}
	}
	if !strings.Contains(result.Prompt, result.Files[0].Path) {
		t.Fatal(result.Prompt)
	}
	if _, err = s.prepareFigma(context.Background(), "[figma_foreign]"); err == nil {
		t.Fatal("unknown Figma key accepted")
	}
	p.fail = true
	if _, err = s.prepareFigma(context.Background(), "["+record.ID+"]"); err == nil {
		t.Fatal("partial prompt returned")
	}
}

func TestFigmaContextReachesTurnAndFailureDoesNot(t *testing.T) {
	t.Setenv("MITODERM_TEST_CODEX", "1")
	executable, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	binary := filepath.Join(t.TempDir(), "codex")
	script := "#!/bin/sh\nexec '" + strings.ReplaceAll(executable, "'", "'\\''") + "' -test.run=^TestFakeCodexProcess$ \"$@\"\n"
	if err = os.WriteFile(binary, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	s := New(t.TempDir(), binary)
	s.home = t.TempDir()
	defer s.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err = s.connect(ctx); err != nil {
		t.Fatal(err)
	}
	p := &promptFigma{}
	s.sources = figma.NewSources(s.home, p, figmaServer)
	record, err := s.sources.Add(ctx, figma.SourceInput{Name: "Card", Description: "Main design", URL: "https://figma.com/design/abc/Test?node-id=1-2", Options: figma.Options{Metadata: true}})
	if err != nil {
		t.Fatal(err)
	}
	send := func() *httptest.ResponseRecorder {
		body, _ := json.Marshal(map[string]any{"text": "Build [" + record.ID + "]", "context": map[string]any{"prompts": []string{"Use Tailwind"}}})
		w := httptest.NewRecorder()
		s.startTurn(w, httptest.NewRequest("POST", "/api/agent/message", bytes.NewReader(body)))
		return w
	}
	if w := send(); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	path := filepath.Join(s.home, "test-last-turn.json")
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var turn struct {
		Input []struct {
			Text string `json:"text"`
		} `json:"input"`
	}
	if err = json.Unmarshal(raw, &turn); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(turn.Input[0].Text, "context:"+record.ID) || !strings.Contains(turn.Input[0].Text, "Use Tailwind") || !strings.Contains(turn.Input[0].Text, ".md") {
		t.Fatal(turn)
	}
	if err = os.Remove(path); err != nil {
		t.Fatal(err)
	}
	s.mu.Lock()
	s.state.Busy = false
	s.mu.Unlock()
	p.fail = true
	if w := send(); w.Code != 502 {
		t.Fatal(w.Code, w.Body)
	}
	if _, err = os.Stat(path); !os.IsNotExist(err) {
		t.Fatal("turn started despite context error")
	}
	s.mu.Lock()
	busy := s.state.Busy
	preparing := s.preparing
	s.mu.Unlock()
	if busy || preparing {
		t.Fatal("request left locked")
	}
}
