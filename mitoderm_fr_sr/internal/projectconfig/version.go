package projectconfig

import (
	"fmt"
	"path"
)

// Version описывает опубликованную реализацию внутри директории vN.
// Все пути считаются от этой директории, а не от корня frontend.
type Version struct {
	SchemaVersion int    `json:"schemaVersion"`         // Версия формата паспорта.
	Version       string `json:"version"`               // Номер должен присутствовать в entity.json.
	Entry         string `json:"entry"`                 // Файл реализации; технический index.ts остаётся снаружи.
	Composition   string `json:"composition,omitempty"` // Отсутствует у сущности без вложенных секций.
}

// Validate проверяет ссылки и строки путей, но не читает файловую систему.
// Существование файлов, символические ссылки и совпадение папки vN проверит публикация.
func (v Version) Validate(entity Entity) error {
	if err := entity.Validate(); err != nil {
		return err
	}
	if v.SchemaVersion != 1 {
		return fmt.Errorf("unsupported version schemaVersion: %d", v.SchemaVersion)
	}
	if !hasVersion(entity, v.Version) {
		return fmt.Errorf("version is not published: %q", v.Version)
	}
	if !relativePath(v.Entry) || path.Ext(v.Entry) != ".tsx" {
		return fmt.Errorf("entry must be a relative TSX path inside the version")
	}
	if v.Composition != "" && (!relativePath(v.Composition) || path.Ext(v.Composition) != ".json") {
		return fmt.Errorf("composition must be a relative JSON path inside the version")
	}
	return nil
}

// hasVersion сравнивает точные номера: v1 не является сокращением для v10.
func hasVersion(entity Entity, version string) bool {
	for _, published := range entity.Versions {
		if published == version {
			return true
		}
	}
	return false
}
