package componentbuilder

import (
	"fmt"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"regexp"
	"strings"
)

// Список принадлежит конкретной версии страницы или компонента. Имена владельцев
// не перечисляются: новый владелец не требует изменений в сервере.
func validateListPath(path string, config projectconfig.Config) error {
	// Только версия сущности внутри одного из настроенных корней, без угадывания страницы.
	roots := "(?:" + regexp.QuoteMeta(config.Paths.PagesRoot) + "|" + regexp.QuoteMeta(config.Paths.ComponentsRoot) + ")"
	pattern := "^" + roots + `/[A-Za-z0-9_][A-Za-z0-9_-]*/v[1-9][0-9]*/([A-Za-z0-9_][A-Za-z0-9_-]*/)*` + regexp.QuoteMeta(config.EntityFiles.Composition) + "$"
	if !regexp.MustCompile(pattern).MatchString(path) {
		return fmt.Errorf("sourceFile должен указывать на список внутри версии страницы или компонента из project.json")
	}
	return nil
}

// os.Root ограничивает чтение frontend-корнем. Символические ссылки запрещены,
// чтобы явно выбранный список не перенаправлял запись на список другого владельца.
func readList(frontendRoot, path string) ([]byte, error) {
	root, err := os.OpenRoot(frontendRoot)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	if err := checkNoSymlinks(root, path); err != nil {
		return nil, err
	}
	return root.ReadFile(path)
}

// Проверяем и родительские папки, чтобы путь не перенаправлял чтение или запись.
func checkNoSymlinks(root *os.Root, path string) error {
	parts := strings.Split(path, "/")
	for i := range parts {
		info, err := root.Lstat(strings.Join(parts[:i+1], "/"))
		if err != nil {
			return err
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return fmt.Errorf("путь не может содержать символические ссылки")
		}
	}
	return nil
}
