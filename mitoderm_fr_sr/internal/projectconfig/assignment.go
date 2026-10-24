package projectconfig

import (
	"bytes"
	"encoding/json"
	"fmt"
	"strings"
)

// Assignment — общий внутренний контракт выбора сущности и конкретной версии.
// JSON-форматы компонентов и маршрутов сохраняют понятные componentId/pageId.
type Assignment struct {
	EntityID string
	Version  string
}

// NewAssignment фиксирует текущую рекомендацию только при новом назначении.
// Эта функция не меняет существующие назначения и не записывает файлы.
func NewAssignment(entity Entity) (Assignment, error) {
	if err := entity.Validate(); err != nil {
		return Assignment{}, err
	}
	return Assignment{EntityID: entity.ID, Version: entity.RecommendedVersion}, nil
}

// Validate запрещает подмену компонента страницей и не выбирает fallback молча.
func (a Assignment) Validate(entity Entity, kind string) error {
	if err := entity.Validate(); err != nil {
		return err
	}
	if entity.Kind != kind {
		return fmt.Errorf("expected %s, got %s", kind, entity.Kind)
	}
	if a.EntityID != entity.ID {
		return fmt.Errorf("assignment references a different entity: %q", a.EntityID)
	}
	if !hasVersion(entity, a.Version) {
		return fmt.Errorf("assignment must reference an explicit published version: %q", a.Version)
	}
	return nil
}

// ComponentPlacement — запись списка секций, а не паспорт самого компонента.
// Key идентифицирует место: при выборе другого компонента он не меняется.
type ComponentPlacement struct {
	Key         string          `json:"key"`
	ComponentID string          `json:"componentId"`
	Version     string          `json:"version"`
	Label       string          `json:"label,omitempty"`
	Props       json.RawMessage `json:"props,omitempty"`      // Только JSON-объект, без функций и TSX.
	DataSource  string          `json:"dataSource,omitempty"` // Имя источника runtime-данных у владельца списка.
	Hidden      bool            `json:"hidden,omitempty"`
}

// Validate проверяет назначение. Совместимость props требует отдельного контракта.
func (p ComponentPlacement) Validate(entity Entity) error {
	if strings.TrimSpace(p.Key) == "" {
		return fmt.Errorf("placement key is required")
	}
	if len(p.Props) > 0 {
		raw := bytes.TrimSpace(p.Props)
		if !json.Valid(raw) || len(raw) == 0 || raw[0] != '{' {
			return fmt.Errorf("placement props must be a JSON object")
		}
	}
	return (Assignment{EntityID: p.ComponentID, Version: p.Version}).Validate(entity, "component")
}

// PageAssignment — только назначение Page; path, children и layout остаются в роутинге.
// Это не замена полной структуры маршрута: нельзя перезаписывать ей весь узел.
type PageAssignment struct {
	PageID  string `json:"pageId"`
	Version string `json:"version"`
}

// Validate использует те же правила, что назначение компонента.
func (p PageAssignment) Validate(entity Entity) error {
	return (Assignment{EntityID: p.PageID, Version: p.Version}).Validate(entity, "page")
}
