package componentbuilder

import (
	"errors"
	"fmt"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

// ErrNameConflict позволяет HTTP-слою отличить занятое имя от ошибки диска.
var ErrNameConflict = errors.New("имя уже занято")

// Новый технический ID — латинское имя с заглавной буквы, максимум 64 символа.
var componentNamePattern = regexp.MustCompile(`^[A-Z][A-Za-z0-9]{0,63}$`)

// ValidateComponentName ничего не переименовывает. Сервер вызывает проверку
// с актуальной конфигурацией непосредственно перед будущей операцией записи.
func ValidateComponentName(frontendRoot, currentID, name string, versions map[string]string) error {
	config, err := projectconfig.Load(frontendRoot)
	if err != nil {
		return err
	}
	return validateConfiguredName(frontendRoot, currentID, name, versions, config)
}

func validateConfiguredName(frontendRoot, currentID, name string, versions map[string]string, config projectconfig.Config) error {
	// Старый сгенерированный ID с подчёркиванием разрешено сохранить как есть.
	if name == currentID && name != "" {
		if _, exists := versions[currentID]; exists {
			return nil
		}
	}
	if !componentNamePattern.MatchString(name) {
		return fmt.Errorf("используйте латинское имя с заглавной буквы, без пробелов, до 64 символов")
	}
	// Проверяем также встроенные компоненты, а не только generated.
	for id := range versions {
		if strings.EqualFold(id, name) {
			return fmt.Errorf("%w: %s", ErrNameConflict, name)
		}
	}
	// Папка может существовать даже без записи в конфигурации.
	root, err := os.OpenRoot(frontendRoot)
	if err != nil {
		return err
	}
	defer root.Close()
	if err := checkNoSymlinks(root, config.Paths.ComponentsRoot); err != nil {
		return err
	}
	entries, err := os.ReadDir(filepath.Join(frontendRoot, config.Paths.ComponentsRoot))
	if err != nil {
		return fmt.Errorf("не удалось проверить папки компонентов: %w", err)
	}
	for _, entry := range entries {
		// Любой объект по этому имени препятствует созданию директории.
		if strings.EqualFold(entry.Name(), name) {
			return fmt.Errorf("%w: путь %s уже существует в generated", ErrNameConflict, name)
		}
	}
	return nil
}
