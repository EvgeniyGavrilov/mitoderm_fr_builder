package agent

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestOldFigmaProfilesDisabled(t *testing.T) {
	home := t.TempDir()
	if err := os.WriteFile(filepath.Join(home, "config.toml"), []byte("[mcp_servers.figma]\nurl='old'\n[mcp_servers.figma_conn_old]\nurl='old'\n[mcp_servers.figma_preview]\nurl='new'\n"), 0600); err != nil {
		t.Fatal(err)
	}
	args, err := disabledLegacyFigma(home)
	if err != nil {
		t.Fatal(err)
	}
	value := strings.Join(args, " ")
	for _, name := range []string{"figma", "figma_conn_old"} {
		if !strings.Contains(value, "mcp_servers."+name+".enabled=false") {
			t.Fatal(value)
		}
	}
	if strings.Contains(value, "figma_preview") {
		t.Fatal("new profile disabled")
	}
}
