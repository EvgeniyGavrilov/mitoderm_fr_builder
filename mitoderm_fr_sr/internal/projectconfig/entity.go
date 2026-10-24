package projectconfig

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

// Entity — будущий единый паспорт. Он не заменяет identity.json автоматически.
type Entity struct {
	SchemaVersion      int      `json:"schemaVersion"`
	ID                 string   `json:"id"`                 // Стабильный технический ID; у новой сущности совпадает с папкой.
	Kind               string   `json:"kind"`               // component или page: отдельные каталоги и назначения.
	Name               string   `json:"name"`               // Название для пользователя; не меняет ID и переводы.
	RecommendedVersion string   `json:"recommendedVersion"` // Только для нового назначения.
	NextVersionNumber  int      `json:"nextVersionNumber"`  // Резервирует номера удалённых версий.
	Versions           []string `json:"versions"`           // Только готовые опубликованные версии.
}

var entityID = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_-]{0,127}$`)
var versionID = regexp.MustCompile(`^v[1-9][0-9]*$`)

// Validate отклоняет повреждённый паспорт, а не исправляет ссылки молча.
func (e Entity) Validate() error {
	if e.SchemaVersion != 1 {
		return fmt.Errorf("unsupported entity schemaVersion: %d", e.SchemaVersion)
	}
	if !entityID.MatchString(e.ID) {
		return fmt.Errorf("invalid entity id: %q", e.ID)
	}
	if e.Kind != "component" && e.Kind != "page" {
		return fmt.Errorf("invalid entity kind: %q", e.Kind)
	}
	if strings.TrimSpace(e.Name) == "" {
		return fmt.Errorf("entity name is required")
	}
	if len(e.Versions) == 0 {
		return fmt.Errorf("entity must have a published version")
	}
	seen := map[string]bool{}
	maximum := 0
	for _, version := range e.Versions {
		if !versionID.MatchString(version) || seen[version] {
			return fmt.Errorf("invalid or duplicate version: %q", version)
		}
		number, err := strconv.Atoi(strings.TrimPrefix(version, "v"))
		if err != nil {
			return fmt.Errorf("version number is too large: %q", version)
		}
		seen[version] = true
		if number > maximum {
			maximum = number
		}
	}
	if !seen[e.RecommendedVersion] {
		return fmt.Errorf("recommendedVersion must reference a published version")
	}
	if e.NextVersionNumber <= maximum {
		return fmt.Errorf("nextVersionNumber must exceed all published versions")
	}
	return nil
}
