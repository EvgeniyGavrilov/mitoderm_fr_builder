package agentcontext

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path"

	"mitoderm.local/service/internal/projectconfig"
)

// Rebind обновляет производные поля копии, сохраняя prompts и дополнительные данные.
// nil означает отсутствующий файл: новая версия получает пустой массив prompts.
func Rebind(data []byte, id, version string) ([]byte, error) {
	if !componentPattern.MatchString(id) || !versionPattern.MatchString(version) {
		return nil, fmt.Errorf("invalid component or version")
	}
	values, prompts, err := contextValues(data)
	if err != nil {
		return nil, err
	}
	context := defaultContext(id, version)
	for name, value := range map[string]any{"componentId": id, "version": version, "componentPath": context.ComponentPath, "guidelinePath": context.GuidelinePath, "prompts": prompts} {
		encoded, err := json.Marshal(value)
		if err != nil {
			return nil, err
		}
		values[name] = encoded
	}
	result, err := json.MarshalIndent(values, "", "  ")
	return append(result, '\n'), err
}

// EnsureMissing создаёт контекст в существующих версиях; имеющиеся файлы не меняет.
func EnsureMissing(frontend string) (int, error) {
	config, err := projectconfig.Load(frontend)
	if err != nil {
		return 0, err
	}
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return 0, err
	}
	defer root.Close()
	components, err := fs.ReadDir(root.FS(), config.Paths.ComponentsRoot)
	if err != nil {
		return 0, err
	}
	count := 0
	for _, entry := range components {
		if !entry.IsDir() {
			continue
		}
		folder := path.Join(config.Paths.ComponentsRoot, entry.Name())
		identity, err := root.ReadFile(path.Join(folder, "identity.json"))
		if os.IsNotExist(err) {
			continue
		}
		if err != nil {
			return count, err
		}
		var record struct{ ID string }
		if json.Unmarshal(identity, &record) != nil || record.ID != entry.Name() {
			return count, fmt.Errorf("invalid identity in %s", folder)
		}
		versions, err := fs.ReadDir(root.FS(), folder)
		if err != nil {
			return count, err
		}
		for _, version := range versions {
			if !versionPattern.MatchString(version.Name()) {
				continue
			}
			if !version.IsDir() {
				return count, fmt.Errorf("version is not a directory: %s", version.Name())
			}
			versionRoot, err := root.OpenRoot(path.Join(folder, version.Name()))
			if err != nil {
				return count, err
			}
			err = ensureContext(versionRoot, config.EntityFiles.AgentContext, record.ID, version.Name())
			versionRoot.Close()
			if err == fs.ErrExist {
				continue
			}
			if err != nil {
				return count, err
			}
			count++
		}
	}
	return count, nil
}

func ensureContext(root *os.Root, name, id, version string) error {
	if _, err := root.Lstat(name); err == nil {
		return fs.ErrExist
	} else if !os.IsNotExist(err) {
		return err
	}
	data, err := Rebind(nil, id, version)
	if err != nil {
		return err
	}
	file, err := root.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
	if err != nil {
		return err
	}
	_, writeErr := file.Write(data)
	closeErr := file.Close()
	if writeErr != nil {
		root.Remove(name)
		return writeErr
	}
	if closeErr != nil {
		root.Remove(name)
		return closeErr
	}
	return nil
}

func contextValues(data []byte) (map[string]json.RawMessage, []string, error) {
	values := map[string]json.RawMessage{}
	prompts := []string{}
	if data != nil {
		if err := json.Unmarshal(data, &values); err != nil || values == nil {
			return nil, nil, fmt.Errorf("invalid agent context JSON")
		}
		if err := json.Unmarshal(values["prompts"], &prompts); err != nil {
			return nil, nil, err
		}
	}
	if err := validatePrompts(prompts); err != nil {
		return nil, nil, err
	}

	return values, prompts, nil
}
