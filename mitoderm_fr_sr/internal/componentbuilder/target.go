package componentbuilder

import (
	"fmt"
	"os"
	"regexp"
	"strings"
)

// Список принадлежит конкретной версии страницы или компонента. Имена владельцев
// не перечисляются: новый владелец не требует изменений в сервере.
var listTarget = regexp.MustCompile(`^src/app/(pages|components)/[A-Za-z0-9_][A-Za-z0-9_-]*/v[1-9][0-9]*/([A-Za-z0-9_][A-Za-z0-9_-]*/)*components-list\.json$`)

func validateListPath(path string) error {
	if !listTarget.MatchString(path) {
		return fmt.Errorf("sourceFile должен указывать на components-list.json внутри версии страницы или компонента")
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
	parts := strings.Split(path, "/")
	for i := range parts {
		info, err := root.Lstat(strings.Join(parts[:i+1], "/"))
		if err != nil {
			return nil, err
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return nil, fmt.Errorf("sourceFile не может содержать символические ссылки")
		}
	}
	return root.ReadFile(path)
}
