package agent

import (
	"context"
	"encoding/json"
	"fmt"
	"mitoderm.local/service/internal/figma"
	"os"
	"path/filepath"
	"sort"
	"testing"
	"time"
)

// Только по явному флагу: проверяет whoami, не запускает модель и не выводит credentials/email.
func TestLiveFigmaIdentity(t *testing.T) {
	if os.Getenv("MITODERM_TEST_LIVE_FIGMA") != "1" {
		t.Skip("manual local diagnostic")
	}
	homes, err := filepath.Glob("../../../agent-data/*/codex")
	if err != nil || len(homes) != 1 {
		t.Fatal("expected exactly one local personal home")
	}
	workspace, _ := filepath.Abs("../../../mitoderm_fr")
	binary, _ := filepath.Abs("../../../agents/node_modules/.bin/codex")
	s := New(workspace, binary)
	s.home, _ = filepath.Abs(homes[0])
	defer s.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if _, err = s.accountClient(ctx); err != nil {
		t.Fatal("start", err)
	}
	if err = s.readAccount(ctx); err != nil {
		t.Fatal("account", err)
	}
	p := &figmaMCP{service: s}
	email, err := p.Email(ctx)
	if err != nil {
		tool, toolErr := p.tool(ctx, "whoami", map[string]any{})
		if toolErr != nil {
			t.Fatal("tool failed", toolErr)
		}
		var value any
		_ = json.Unmarshal(tool.Structured, &value)
		t.Log("structured shape", figmaShape(value))
		for _, part := range tool.Content {
			if json.Unmarshal([]byte(part.Text), &value) == nil {
				t.Log("text JSON shape", figmaShape(value))
			} else {
				t.Log("text is non-JSON, bytes", len(part.Text))
			}
		}
		t.Fatal("identity", err)
	}
	if email == "" {
		t.Fatal("empty identity")
	}
	t.Log("Figma identity verified (email not printed)")
	if link := os.Getenv("MITODERM_TEST_FIGMA_URL"); link != "" {
		target, err := figma.ParseTarget(link)
		if err != nil {
			t.Fatal("link parse failed", err)
		}
		if err := p.Check(ctx, target); err != nil {
			t.Fatal("metadata access failed", err)
		}
		t.Log("Requested Figma node is readable (design contents not printed)")
	}

}

// Выводим только структуру JSON, без значений, email и credentials.
func figmaShape(value any) string {
	switch v := value.(type) {
	case map[string]any:
		keys := []string{}
		for k, x := range v {
			keys = append(keys, k+":"+figmaShape(x))
		}
		sort.Strings(keys)
		return fmt.Sprint(keys)
	case []any:
		parts := []string{}
		for _, x := range v {
			parts = append(parts, figmaShape(x))
		}
		return fmt.Sprint(parts)
	default:
		return fmt.Sprintf("%T", value)
	}
}
