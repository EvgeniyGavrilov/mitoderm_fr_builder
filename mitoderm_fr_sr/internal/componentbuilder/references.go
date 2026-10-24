package componentbuilder

import (
	"io/fs"
	"os"
	"strings"

	"mitoderm.local/service/internal/projectconfig"
)

// walkReferences посещает исходники, настроенные каталоги и JSON рекомендаций.
// Перекрывающиеся корни обходятся один раз; node_modules и весь проект не сканируются.
func walkReferences(root *os.Root, config projectconfig.Config, visit fs.WalkDirFunc) error {
	candidates := []string{"src", config.Paths.ComponentsRoot, config.Paths.PagesRoot, config.Paths.LegacyVersions}
	var roots []string
	for _, candidate := range candidates {
		covered := false
		for _, other := range roots {
			if candidate == other || strings.HasPrefix(candidate, other+"/") {
				covered = true
				break
			}
		}
		if covered {
			continue
		}
		// Более широкий новый корень заменяет уже добавленные вложенные пути.
		kept := roots[:0]
		for _, other := range roots {
			if !strings.HasPrefix(other, candidate+"/") {
				kept = append(kept, other)
			}
		}
		roots = append(kept, candidate)
	}
	for _, path := range roots {
		if err := checkNoSymlinks(root, path); err != nil {
			// Отсутствующая папка страниц допустима в проекте без страниц.
			if os.IsNotExist(err) {
				continue
			}
			return err
		}
		if err := fs.WalkDir(root.FS(), path, visit); err != nil {
			return err
		}
	}
	return nil
}
