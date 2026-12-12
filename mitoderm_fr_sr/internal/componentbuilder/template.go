package componentbuilder

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"mitoderm.local/service/internal/agentcontext"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"regexp"
	"strings"
)

// copyTemplate переносит файлы без изменения содержимого в план новой папки.
// Запись плана на диск остаётся отдельным следующим этапом.
func copyTemplate(frontendRoot, id string) (map[string]string, error) {
	config, err := projectconfig.Load(frontendRoot)
	if err != nil {
		return nil, err
	}
	return copyConfiguredTemplate(frontendRoot, id, config)
}

// Шаблон и целевая папка определяются картой, а не содержимым запроса браузера.
func copyConfiguredTemplate(frontendRoot, id string, config projectconfig.Config) (map[string]string, error) {
	destination := config.Paths.ComponentsRoot + "/" + id + "/"
	files := make(map[string]string)
	if frontendRoot == "" {
		return nil, fmt.Errorf("не задан корень frontend")
	}
	project, err := os.OpenRoot(frontendRoot)
	if err != nil {
		return nil, err
	}
	defer project.Close()
	if err := checkNoSymlinks(project, config.Paths.ComponentTemplate); err != nil {
		return nil, err
	}
	template, err := project.OpenRoot(config.Paths.ComponentTemplate)
	if err != nil {
		return nil, err
	}
	defer template.Close()
	err = fs.WalkDir(template.FS(), ".", func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if entry.Type()&fs.ModeSymlink != 0 {
			return fmt.Errorf("шаблон не должен содержать symlink: %s", path)
		}
		if entry.IsDir() {
			return nil
		}
		content, err := template.ReadFile(path)
		if err != nil {
			return err
		}
		files[destination+path] = string(content)
		return nil
	})
	if err != nil {
		return nil, err
	}
	// Производные поля контекста шаблона привязываются к новой сущности.
	for file, content := range files {
		relative := strings.TrimPrefix(file, destination)
		parts := strings.Split(relative, "/")
		if len(parts) == 2 && parts[1] == config.EntityFiles.AgentContext && regexp.MustCompile(`^v[1-9][0-9]*$`).MatchString(parts[0]) {
			data, err := agentcontext.Rebind([]byte(content), id, parts[0])
			if err != nil {
				return nil, err
			}
			files[file] = string(data)
		}
	}
	// Единственный создаваемый файл — метаданные, а не сгенерированный TSX.
	record := map[string]any{"schemaVersion": 1, "kind": "component", "recommendedVersion": "v1", "nextVersionNumber": 2, "versions": []string{"v1"}}
	if content := files[destination+config.EntityFiles.Identity]; content != "" {
		if err := json.Unmarshal([]byte(content), &record); err != nil {
			return nil, err
		}
	}
	record["id"] = id
	identity, err := json.MarshalIndent(record, "", "  ")
	if err != nil {
		return nil, err
	}
	files[destination+"identity.json"] = string(identity) + "\n"
	if template, exists := files[destination+"index.template.ts"]; exists {
		if _, exists := files[destination+"v1/useVersion.ts"]; !exists {
			return nil, fmt.Errorf("шаблон версии не содержит v1/useVersion.ts")
		}
		index, err := renderComponentIndex(template, []string{"v1"})
		if err != nil {
			return nil, err
		}
		files[destination+"index.ts"] = index
	}
	return files, nil
}
