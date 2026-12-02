package componentareas

import (
	"bytes"
	"encoding/json"
	"fmt"
)

// ConvertLegacyDocument explicitly extracts link geometry and captions from an old component document.
// It performs no I/O and never includes images or component-specific extensions in its result.
func ConvertLegacyDocument(stored []byte) (LayerDocument, error) {
	if len(stored) > maxDocument {
		return LayerDocument{}, fmt.Errorf("document exceeds 2 MB")
	}
	var raw struct {
		SchemaVersion int             `json:"schemaVersion"`
		Enabled       json.RawMessage `json:"enabled"`
		Areas         []struct {
			ID      string          `json:"id"`
			Name    *string         `json:"name"`
			Href    string          `json:"href"`
			Label   json.RawMessage `json:"label"`
			Desktop json.RawMessage `json:"desktop"`
			Mobile  json.RawMessage `json:"mobile"`
		} `json:"areas"`
	}
	if json.Unmarshal(stored, &raw) != nil || raw.SchemaVersion != 1 || raw.Areas == nil || len(raw.Areas) > 200 {
		return LayerDocument{}, fmt.Errorf("invalid stored areas")
	}
	// enabled is additive to legacy schema 1. Absence is valid only for the original image format.
	if raw.Enabled == nil && !validDocument(json.RawMessage(stored)) {
		return LayerDocument{}, fmt.Errorf("invalid legacy areas")
	}
	enabled := true
	if raw.Enabled != nil {
		if bytes.Equal(bytes.TrimSpace(raw.Enabled), []byte("null")) || json.Unmarshal(raw.Enabled, &enabled) != nil {
			return LayerDocument{}, fmt.Errorf("invalid stored enabled flag")
		}
	}
	areas := make([]map[string]any, 0, len(raw.Areas))
	for _, area := range raw.Areas {
		var labels map[string]json.RawMessage
		if json.Unmarshal(area.Label, &labels) != nil {
			return LayerDocument{}, fmt.Errorf("invalid stored labels")
		}
		for _, lang := range []string{"en", "ru", "he"} {
			var label string
			if len(labels[lang]) == 0 || bytes.Equal(bytes.TrimSpace(labels[lang]), []byte("null")) || json.Unmarshal(labels[lang], &label) != nil {
				return LayerDocument{}, fmt.Errorf("invalid stored labels")
			}
		}
		var captions Labels
		if err := json.Unmarshal(area.Label, &captions); err != nil {
			return LayerDocument{}, err
		}
		name := area.ID
		if area.Name != nil {
			name = *area.Name
		}
		areas = append(areas, map[string]any{"id": area.ID, "name": name, "href": area.Href, "label": captions, "desktop": area.Desktop, "mobile": area.Mobile})
	}
	encoded, err := json.Marshal(map[string]any{"schemaVersion": 1, "enabled": enabled, "areas": areas})
	if err != nil {
		return LayerDocument{}, err
	}
	return parseLayer(encoded)
}

// mergeDocument is used only by the legacy component endpoint to retain its extensions.
func mergeDocument(stored, incoming []byte) ([]byte, error) {
	var current, next map[string]json.RawMessage
	if json.Unmarshal(stored, &current) != nil || json.Unmarshal(incoming, &next) != nil || next == nil {
		return nil, fmt.Errorf("invalid document")
	}
	if current == nil {
		current = map[string]json.RawMessage{}
	}
	var oldAreas, newAreas []map[string]json.RawMessage
	if data := current["areas"]; data != nil && json.Unmarshal(data, &oldAreas) != nil {
		return nil, fmt.Errorf("invalid stored areas")
	}
	if json.Unmarshal(next["areas"], &newAreas) != nil {
		return nil, fmt.Errorf("invalid areas")
	}
	byID := map[string]map[string]json.RawMessage{}
	for _, area := range oldAreas {
		var id string
		_ = json.Unmarshal(area["id"], &id)
		byID[id] = area
	}
	for i, area := range newAreas {
		var id string
		_ = json.Unmarshal(area["id"], &id)
		previous := byID[id]
		if previous == nil {
			continue
		}
		for key, value := range area {
			if key == "label" {
				var oldLabels, newLabels map[string]json.RawMessage
				_ = json.Unmarshal(previous[key], &oldLabels)
				_ = json.Unmarshal(value, &newLabels)
				if oldLabels != nil && newLabels != nil {
					for lang, label := range newLabels {
						oldLabels[lang] = label
					}
					value, _ = json.Marshal(oldLabels)
				}
			}
			previous[key] = value
		}
		newAreas[i] = previous
	}
	for key, value := range next {
		current[key] = value
	}
	current["areas"], _ = json.Marshal(newAreas)
	output, err := json.MarshalIndent(current, "", "  ")
	if err != nil {
		return nil, err
	}
	return append(output, '\n'), nil
}
