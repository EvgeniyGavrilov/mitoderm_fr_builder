package agentcontext

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"path"
	"strings"
)

// RebindFor сохраняет пользовательские требования, обновляя тип и адрес версии.
// Старый Rebind остаётся совместимым с действующим API компонентов.
func RebindFor(config projectconfig.Config, kind projectconfig.EntityKind, data []byte, id, version string) ([]byte, error) {
	location, err := config.LocateVersion(kind, id, version)
	if err != nil {
		return nil, err
	}
	values, prompts, err := contextValues(data)
	if err != nil {
		return nil, err
	}
	delete(values, "componentId")
	delete(values, "componentPath")
	for name, value := range map[string]any{"kind": kind, "entityId": id, "version": version, "entityPath": id + "/" + version, "guidelinePath": location.GuidelinePath, "prompts": prompts} {
		values[name], _ = json.Marshal(value)
	}
	result, err := json.MarshalIndent(values, "", "  ")
	return append(result, '\n'), err
}

// EnsureMissingFor работает с разделом из project.json и никогда не заменяет существующий контекст.
func EnsureMissingFor(frontend string, kind projectconfig.EntityKind) (int, error) {
	config, err := projectconfig.Load(frontend)
	if err != nil {
		return 0, err
	}
	folder, err := config.EntityRoot(kind)
	if err != nil {
		return 0, err
	}
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return 0, err
	}
	defer root.Close()
	if err = checkEntityPath(root, folder); err != nil {
		return 0, err
	}
	entries, err := fs.ReadDir(root.FS(), folder)
	if err != nil {
		return 0, err
	}
	count := 0
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		created, err := ensureEntityContexts(root, config, kind, folder, entry.Name())
		count += created
		if err != nil {
			return count, err
		}
	}
	return count, nil
}

// Одна сущность сохраняет свой ID и получает контекст только в существующих версиях.
func ensureEntityContexts(root *os.Root, config projectconfig.Config, kind projectconfig.EntityKind, folder, id string) (int, error) {
	identityPath := path.Join(folder, id, config.EntityFiles.Identity)
	if err := checkEntityPath(root, identityPath); os.IsNotExist(err) {
		return 0, nil
	} else if err != nil {
		return 0, err
	}
	identity, err := root.ReadFile(identityPath)
	if err != nil {
		return 0, err
	}
	var record struct{ ID string }
	if json.Unmarshal(identity, &record) != nil || record.ID != id {
		return 0, fmt.Errorf("invalid identity: %s", identityPath)
	}
	versions, err := fs.ReadDir(root.FS(), path.Join(folder, id))
	if err != nil {
		return 0, err
	}
	count := 0
	for _, version := range versions {
		if !versionPattern.MatchString(version.Name()) {
			continue
		}
		if !version.IsDir() {
			return count, fmt.Errorf("invalid version directory: %s", version.Name())
		}
		created, err := ensureTypedContext(root, config, kind, id, version.Name())
		if err != nil {
			return count, err
		}
		if created {
			count++
		}
	}
	return count, nil
}

// Проверка существования предшествует генерации: содержимое старого файла не меняем.
func ensureTypedContext(root *os.Root, config projectconfig.Config, kind projectconfig.EntityKind, id, version string) (bool, error) {
	location, err := config.LocateVersion(kind, id, version)
	if err != nil {
		return false, err
	}
	if err = checkEntityPath(root, location.VersionRoot); err != nil {
		return false, err
	}
	if _, err = root.Lstat(location.ContextPath); err == nil {
		return false, nil
	} else if !os.IsNotExist(err) {
		return false, err
	}
	data, err := RebindFor(config, kind, nil, id, version)
	if err != nil {
		return false, err
	}
	file, err := root.OpenFile(location.ContextPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
	if err != nil {
		return false, err
	}
	_, writeErr := file.Write(data)
	if err = errors.Join(writeErr, file.Close()); err != nil {
		_ = root.Remove(location.ContextPath)
		return false, err
	}
	return true, nil
}

func checkEntityPath(root *os.Root, name string) error {
	parts := strings.Split(name, "/")
	for i := range parts {
		info, err := root.Lstat(strings.Join(parts[:i+1], "/"))
		if err != nil {
			return err
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return fmt.Errorf("entity path cannot contain symlinks")
		}
	}
	return nil
}
