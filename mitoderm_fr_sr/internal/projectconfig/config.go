// Package projectconfig описывает общие JSON-контракты страниц и компонентов.
// Пакет только читает и проверяет данные: существующие операции пока не мигрированы.
package projectconfig

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path"
	"strings"
)

// ConfigPath — единственный фиксированный путь: остальные задаёт сам JSON.
const ConfigPath = "src/app/config/project.json"
const DefaultClientRoot = "client"

// Config содержит только публичную структуру проекта, без секретов и токенов.
type Config struct {
	SchemaVersion int         `json:"schemaVersion"` // Версия формата, а не версия компонента.
	Paths         Paths       `json:"paths"`         // Пути относительно корня frontend.
	EntityFiles   EntityFiles `json:"entityFiles"`   // Имена файлов внутри сущности или версии.
}

// Paths отделяет расположение сущностей от использующего их Go-кода.
type Paths struct {
	ComponentsRoot    string `json:"componentsRoot"`
	PagesRoot         string `json:"pagesRoot"`
	Routes            string `json:"routes"`
	ComponentTemplate string `json:"componentTemplate"`
	PageTemplate      string `json:"pageTemplate"`
	LegacyVersions    string `json:"legacyVersions"` // Переходный файл рекомендаций до миграции entity.json.
	ClientRoot        string `json:"clientRoot"`     // Корень собранного клиентского приложения.
}

// EntityFiles описывает соглашения для будущих операций с паспортами.
type EntityFiles struct {
	Identity        string `json:"identity"`
	Guidelines      string `json:"guidelines"`
	Manifest        string `json:"manifest"`
	VersionManifest string `json:"versionManifest"`
	Composition     string `json:"composition"`
	AgentContext    string `json:"agentContext"`
	PreviewFixtures string `json:"previewFixtures"`
}

// Decode читает ровно один JSON-объект и отклоняет неизвестные поля и форматы.
func Decode(reader io.Reader) (Config, error) {
	var config Config
	decoder := json.NewDecoder(reader)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&config); err != nil {
		return Config{}, fmt.Errorf("project config: %w", err)
	}
	var extra any
	if err := decoder.Decode(&extra); err != io.EOF {
		return Config{}, fmt.Errorf("project config: expected exactly one JSON object")
	}
	if config.Paths.ClientRoot == "" {
		config.Paths.ClientRoot = DefaultClientRoot
	}
	if err := config.Validate(); err != nil {
		return Config{}, err
	}
	return config, nil
}

// Load читает карту из заданного frontend-корня, ничего не записывая на диск.
func Load(frontendRoot string) (Config, error) {
	root, err := os.OpenRoot(frontendRoot)
	if err != nil {
		return Config{}, err
	}
	defer root.Close()
	// Не позволяем подменить карту символической ссылкой даже внутри корня.
	parts := strings.Split(ConfigPath, "/")
	for i := range parts {
		info, err := root.Lstat(strings.Join(parts[:i+1], "/"))
		if err != nil {
			return Config{}, err
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return Config{}, fmt.Errorf("project config: symlinks are not allowed")
		}
	}
	file, err := root.Open(ConfigPath)
	if err != nil {
		return Config{}, err
	}
	defer file.Close()
	return Decode(file)
}

// relativePath принимает только канонические относительные пути с разделителем /.
func relativePath(value string) bool {
	if value == "" || value == "." || path.IsAbs(value) || path.Clean(value) != value || strings.ContainsAny(value, "\\:\x00") {
		return false
	}
	for _, part := range strings.Split(value, "/") {
		if part == ".." || part == "." || strings.TrimSpace(part) != part {
			return false
		}
	}
	return true
}

// Validate проверяет структуру; наличие директорий проверяет вызывающая операция.
func (c Config) Validate() error {
	if c.SchemaVersion != 1 {
		return fmt.Errorf("unsupported project schemaVersion: %d", c.SchemaVersion)
	}
	directories := []string{c.Paths.ComponentsRoot, c.Paths.PagesRoot, c.Paths.ComponentTemplate, c.Paths.PageTemplate}
	for i, directory := range directories {
		if !relativePath(directory) {
			return fmt.Errorf("invalid project directory: %q", directory)
		}
		for _, other := range directories[:i] {
			if directory == other || strings.HasPrefix(directory, other+"/") || strings.HasPrefix(other, directory+"/") {
				return fmt.Errorf("project directories must not overlap: %q, %q", directory, other)
			}
		}
	}
	if !relativePath(c.Paths.ClientRoot) {
		return fmt.Errorf("invalid client root: %q", c.Paths.ClientRoot)
	}
	for _, source := range directories {
		if c.Paths.ClientRoot == source || strings.HasPrefix(c.Paths.ClientRoot, source+"/") || strings.HasPrefix(source, c.Paths.ClientRoot+"/") {
			return fmt.Errorf("client root must not overlap source directories: %q", c.Paths.ClientRoot)
		}
	}
	if !relativePath(c.Paths.Routes) || path.Ext(c.Paths.Routes) != ".json" {
		return fmt.Errorf("routes must be a relative JSON path")
	}
	if !relativePath(c.Paths.LegacyVersions) || path.Ext(c.Paths.LegacyVersions) != ".json" || c.Paths.LegacyVersions == c.Paths.Routes {
		return fmt.Errorf("legacyVersions must be a separate relative JSON path")
	}
	if !relativePath(c.EntityFiles.Guidelines) || path.Base(c.EntityFiles.Guidelines) != c.EntityFiles.Guidelines || path.Ext(c.EntityFiles.Guidelines) != ".md" {
		return fmt.Errorf("invalid guidelines filename")
	}
	names := []string{c.EntityFiles.Identity, c.EntityFiles.Manifest, c.EntityFiles.VersionManifest, c.EntityFiles.Composition, c.EntityFiles.AgentContext, c.EntityFiles.PreviewFixtures}
	seen := map[string]bool{}
	for _, name := range names {
		if !relativePath(name) || path.Base(name) != name || path.Ext(name) != ".json" || seen[name] {
			return fmt.Errorf("invalid or duplicate entity filename: %q", name)
		}
		seen[name] = true
	}
	return nil
}
