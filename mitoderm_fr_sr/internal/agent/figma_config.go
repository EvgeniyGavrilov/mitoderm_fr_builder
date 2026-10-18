package agent

import (
	"errors"
	"os"
	"path/filepath"
	"regexp"
)

// CLI объединяет таблицы mcp_servers со старым config.toml. Поэтому явное новое
// значение всей таблицы не отключает прежние профили: отключаем их по именам.
// Читаем только имена секций; файл, секреты и сохраненные подключения не меняем.
var legacyFigmaSection = regexp.MustCompile(`(?m)^\s*\[mcp_servers\."?(figma(?:_[A-Za-z0-9_-]+)?)"?\]\s*(?:#.*)?$`)

func disabledLegacyFigma(home string) ([]string, error) {
	data, err := os.ReadFile(filepath.Join(home, "config.toml"))
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	args := []string{}
	seen := map[string]bool{}
	for _, match := range legacyFigmaSection.FindAllSubmatch(data, -1) {
		name := string(match[1])
		if name == figmaServer || seen[name] {
			continue
		}
		seen[name] = true
		args = append(args, "-c", "mcp_servers."+name+".enabled=false")
	}
	return args, nil
}
