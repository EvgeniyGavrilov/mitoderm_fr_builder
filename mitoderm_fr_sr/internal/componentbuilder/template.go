package componentbuilder

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
)

// copyTemplate переносит файлы без изменения содержимого в план новой папки.
// Запись плана на диск остаётся отдельным следующим этапом.
func copyTemplate(frontendRoot, id string) (map[string]string, error) {
	root := "src/app/components/" + id + "/"
	files := make(map[string]string)
	if frontendRoot == "" {
		return nil, fmt.Errorf("не задан корень frontend")
	}
	template := os.DirFS(filepath.Join(frontendRoot, "templates", "component"))
	err := fs.WalkDir(template, ".", func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if entry.Type()&fs.ModeSymlink != 0 {
			return fmt.Errorf("шаблон не должен содержать symlink: %s", path)
		}
		if entry.IsDir() {
			return nil
		}
		content, err := fs.ReadFile(template, path)
		if err != nil {
			return err
		}
		files[root+path] = string(content)
		return nil
	})
	if err != nil {
		return nil, err
	}
	// Единственный создаваемый файл — метаданные, а не сгенерированный TSX.
	identity, err := json.MarshalIndent(map[string]string{"id": id}, "", "  ")
	if err != nil {
		return nil, err
	}
	files[root+"identity.json"] = string(identity) + "\n"
	return files, nil
}
