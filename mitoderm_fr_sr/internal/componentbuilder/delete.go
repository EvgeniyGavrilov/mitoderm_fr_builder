package componentbuilder

import (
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
)

// DeleteComponent удаляет экземпляр и ссылки списков; чужой код с прямыми ссылками блокирует удаление.
func DeleteComponent(frontendRoot, id string) (result error) {
	renameMu.Lock()
	defer renameMu.Unlock()
	unlockAreas := componentareas.LockDocuments()
	defer unlockAreas()
	if !regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]{0,127}$`).MatchString(id) {
		return fmt.Errorf("некорректный ID")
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
	folder := project.Paths.ComponentsRoot + "/" + id
	if err := checkNoSymlinks(root, folder); err != nil {
		return err
	}
	info, err := root.Lstat(folder)
	if err != nil {
		return err
	}
	if !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
		return fmt.Errorf("ожидалась папка")
	}
	data, err := readList(frontendRoot, folder+"/identity.json")
	if err != nil {
		return err
	}
	var identity struct{ ID string }
	if json.Unmarshal(data, &identity) != nil || identity.ID != id {
		return fmt.Errorf("identity не соответствует ID")
	}
	configData, err := readList(frontendRoot, project.Paths.LegacyVersions)
	if err != nil {
		return err
	}
	var registered map[string]string
	if err := json.Unmarshal(configData, &registered); err != nil {
		return err
	}
	if _, ok := registered[id]; !ok {
		return fmt.Errorf("component is not registered")
	}

	type change struct {
		path          string
		before, after []byte
	}
	var changes []change
	err = walkReferences(root, project, func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if path == folder {
			return fs.SkipDir
		}
		if entry.Type()&fs.ModeSymlink != 0 {
			return fmt.Errorf("symlink: %s", path)
		}
		if entry.IsDir() {
			return nil
		}
		switch filepath.Ext(path) {
		case ".ts", ".tsx", ".js", ".jsx", ".json", ".css":
		default:
			return nil
		}
		data, err := root.ReadFile(path)
		if err != nil {
			return err
		}
		var next []byte
		switch {
		case path == project.Paths.LegacyVersions:
			var versions map[string]string
			if err = json.Unmarshal(data, &versions); err != nil {
				return err
			}
			if _, ok := versions[id]; !ok {
				return fmt.Errorf("ID не зарегистрирован")
			}
			delete(versions, id)
			next, err = json.MarshalIndent(versions, "", "  ")
		case path == project.Paths.PagesRoot+"/components-required.json":
			var requirements map[string]json.RawMessage
			if err = json.Unmarshal(data, &requirements); err != nil {
				return err
			}
			if _, ok := requirements[id]; !ok {
				return nil
			}
			delete(requirements, id)
			next, err = json.MarshalIndent(requirements, "", "  ")
		case (strings.HasPrefix(path, project.Paths.PagesRoot+"/") || strings.HasPrefix(path, project.Paths.ComponentsRoot+"/")) && filepath.Base(path) == project.EntityFiles.Composition:
			var blocks []map[string]json.RawMessage
			if err = json.Unmarshal(data, &blocks); err != nil {
				return err
			}
			kept := make([]map[string]json.RawMessage, 0, len(blocks))
			for _, block := range blocks {
				var componentID string
				if err = json.Unmarshal(block["componentId"], &componentID); err != nil {
					return err
				}
				if componentID != id {
					kept = append(kept, block)
				}
			}
			if len(kept) == len(blocks) {
				return nil
			}
			next, err = json.MarshalIndent(kept, "", "  ")
		default:
			if renameReferences(string(data), id, "__deleted__") != string(data) {
				return fmt.Errorf("сначала уберите ссылку из %s", path)
			}
			return nil
		}
		if err != nil {
			return err
		}
		changes = append(changes, change{path, data, next})
		return nil
	})
	if err != nil {
		return err
	}
	// Снимки проверяем до изменений.
	for _, item := range changes {
		current, err := root.ReadFile(item.path)
		if err != nil {
			return err
		}
		if string(current) != string(item.before) {
			return fmt.Errorf("файл изменился: %s", item.path)
		}
	}
	backup, err := os.MkdirTemp(frontendRoot, ".component-delete-")
	if err != nil {
		return err
	}
	backupPath := filepath.Base(backup) + "/component"
	if err = root.Rename(folder, backupPath); err != nil {
		os.Remove(backup)
		return err
	}
	var written []change
	defer func() {
		if result != nil {
			for i := len(written) - 1; i >= 0; i-- {
				result = errors.Join(result, replace(root, written[i].path, written[i].before))
			}
			result = errors.Join(result, root.Rename(backupPath, folder))
			_ = os.Remove(backup)
		}
	}()
	for _, item := range changes {
		if err = replace(root, item.path, item.after); err != nil {
			return err
		}
		written = append(written, item)
	}
	// Данные удалены из рабочего дерева. Очистка резервной папки идёт последней.
	// Ошибка очистки не запускает восстановление уже частично удалённой копии.
	if err = os.RemoveAll(backup); err != nil {
		fmt.Fprintf(os.Stderr, "component deletion backup cleanup: %v\n", err)
	}
	return nil
}
