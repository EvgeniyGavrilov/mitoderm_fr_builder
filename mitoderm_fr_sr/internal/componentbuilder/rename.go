package componentbuilder

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"mitoderm.local/service/internal/componentareas"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
)

// Один процесс не должен одновременно переименовывать разные связанные файлы.
var renameMu sync.Mutex

// RenameComponent меняет технический ID и ссылки. HTTP и UI подключаются отдельно.
// При ошибке записи выполняется откат; аварийное завершение процесса не покрывается.
func RenameComponent(frontendRoot, currentID, newName string) (result error) {
	renameMu.Lock()
	defer renameMu.Unlock()
	unlockAreas := componentareas.LockDocuments()
	defer unlockAreas()
	if !regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]{0,127}$`).MatchString(currentID) {
		return fmt.Errorf("некорректный текущий ID")
	}
	project, err := projectconfig.Load(frontendRoot)
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(frontendRoot)
	if err != nil {
		return err
	}
	defer root.Close()
	oldFolder := project.Paths.ComponentsRoot + "/" + currentID
	newFolder := project.Paths.ComponentsRoot + "/" + newName
	if err := checkNoSymlinks(root, oldFolder); err != nil {
		return err
	}
	info, err := root.Lstat(oldFolder)
	if err != nil {
		return err
	}
	if !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
		return fmt.Errorf("ожидалась папка компонента")
	}
	identity, err := readList(frontendRoot, oldFolder+"/identity.json")
	if err != nil {
		return err
	}
	var metadata struct {
		ID string `json:"id"`
	}
	if json.Unmarshal(identity, &metadata) != nil || metadata.ID != currentID {
		return fmt.Errorf("identity.json не соответствует папке")
	}
	config, err := readList(frontendRoot, project.Paths.LegacyVersions)
	if err != nil {
		return err
	}
	var versions map[string]string
	if err = json.Unmarshal(config, &versions); err != nil {
		return err
	}
	if _, ok := versions[currentID]; !ok {
		return fmt.Errorf("компонент отсутствует в конфигурации")
	}
	if err = validateConfiguredName(frontendRoot, currentID, newName, versions, project); err != nil {
		return err
	}
	if currentID == newName {
		return nil
	}

	// Сначала читаем все изменения; до завершения подготовки запись запрещена.
	type change struct {
		path          string
		before, after []byte
	}
	var changes []change
	err = walkReferences(root, project, func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if entry.Type()&fs.ModeSymlink != 0 {
			return fmt.Errorf("символическая ссылка требует ручной проверки: %s", path)
		}
		if entry.IsDir() {
			return nil
		}
		// Areas belong to the containing folder. Their IDs, captions, URLs and legacy
		// image metadata are user content, not component-ID references to rewrite.
		if (filepath.Base(path) == "areas.json" || filepath.Base(path) == "link-areas.json") && strings.HasPrefix(path, project.Paths.ComponentsRoot+"/") {
			return nil
		}
		switch filepath.Ext(path) {
		case ".ts", ".tsx", ".js", ".jsx", ".json", ".css", ".md":
		default:
			return nil
		}
		data, err := root.ReadFile(path)
		if err != nil {
			return err
		}
		next := renameReferences(string(data), currentID, newName)
		if next != string(data) {
			changes = append(changes, change{path, data, []byte(next)})
		}
		return nil
	})
	if err != nil {
		return err
	}
	// Проверка снимков до первого изменения защищает от уже обнаруженных внешних правок.
	for _, item := range changes {
		current, err := root.ReadFile(item.path)
		if err != nil {
			return err
		}
		if !bytes.Equal(current, item.before) {
			return fmt.Errorf("файл изменился: %s", item.path)
		}
	}
	var written []change
	moved := false
	defer func() {
		if result == nil {
			return
		}
		// Возвращаем прежние пути прежде, чем восстанавливать содержимое файлов.
		if moved {
			if err := root.Rename(newFolder, oldFolder); err != nil {
				result = errors.Join(result, err)
				return
			}
		}
		for i := len(written) - 1; i >= 0; i-- {
			result = errors.Join(result, replace(root, written[i].path, written[i].before))
		}
	}()
	for _, item := range changes {
		if err = replace(root, item.path, item.after); err != nil {
			return err
		}
		written = append(written, item)
	}
	if err = root.Rename(oldFolder, newFolder); err != nil {
		return err
	}
	moved = true
	return nil
}

// Изменяем только строковые ссылки: точный ID, namespace перевода и сегмент пути.
// Обычные слова и ID с похожим началом остаются без изменений.
func renameReferences(source, oldID, newID string) string {
	literals := regexp.MustCompile(`"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60[^\x60]*\x60`)
	return literals.ReplaceAllStringFunc(source, func(literal string) string {
		value := literal[1 : len(literal)-1]
		if value == oldID {
			value = newID
		} else if strings.HasPrefix(value, oldID+".") {
			value = newID + value[len(oldID):]
		} else {
			parts := strings.Split(value, "/")
			for i, part := range parts {
				if part == oldID {
					parts[i] = newID
				}
			}
			value = strings.Join(parts, "/")
		}
		return literal[:1] + value + literal[len(literal)-1:]
	})
}
