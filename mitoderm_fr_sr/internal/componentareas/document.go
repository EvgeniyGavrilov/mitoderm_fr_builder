package componentareas

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math"
	"net/url"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Bounds is [centerX, centerY, width, height], in percent of the component layer.
type Bounds [4]float64

// Labels contains plain text captions; empty translations are allowed.
type Labels struct {
	EN string `json:"en"`
	RU string `json:"ru"`
	HE string `json:"he"`
}

// Area belongs to its containing component/version, not to an image or video scene.
type Area struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Href    string `json:"href"`
	Label   Labels `json:"label"`
	Desktop Bounds `json:"desktop"`
	Mobile  Bounds `json:"mobile"`
}

// LayerDocument is the image-independent editing contract. Ownership is in the API envelope/path.
type LayerDocument struct {
	SchemaVersion int    `json:"schemaVersion"`
	Enabled       bool   `json:"enabled"`
	Areas         []Area `json:"areas"`
}

func object(data []byte, keys ...string) (map[string]json.RawMessage, error) {
	var values map[string]json.RawMessage
	if json.Unmarshal(data, &values) != nil || values == nil || len(values) != len(keys) {
		return nil, fmt.Errorf("expected fields: %s", strings.Join(keys, ", "))
	}
	for _, key := range keys {
		if len(values[key]) == 0 || bytes.Equal(bytes.TrimSpace(values[key]), []byte("null")) {
			return nil, fmt.Errorf("required field: %s", key)
		}
	}
	return values, nil
}

func textValue(value string, limit int, multiline bool) bool {
	return utf8.ValidString(value) && len(value) <= limit && strings.IndexFunc(value, func(r rune) bool {
		return unicode.IsControl(r) && !(multiline && (r == '\n' || r == '\t'))
	}) < 0
}

func validHref(href string) bool {
	if href == "" || !textValue(href, 2048, false) || strings.Contains(href, "\\") || strings.IndexFunc(href, unicode.IsSpace) >= 0 {
		return false
	}
	u, err := url.Parse(href)
	if err != nil || u.User != nil || u.Opaque != "" || strings.Contains(u.Path, "\\") || strings.IndexFunc(u.Path, unicode.IsControl) >= 0 {
		return false
	}
	if u.Scheme != "" {
		return (u.Scheme == "http" || u.Scheme == "https") && u.Hostname() != ""
	}
	if u.Host != "" || strings.HasPrefix(href, "//") {
		return false
	}
	return (strings.HasPrefix(href, "/") && !strings.HasPrefix(u.Path, "//")) || (strings.HasPrefix(href, "#") && len(href) > 1)
}

func parseBounds(data []byte) (Bounds, error) {
	var values []*float64
	var bounds Bounds
	if json.Unmarshal(data, &values) != nil || len(values) != 4 {
		return bounds, fmt.Errorf("expected [centerX, centerY, width, height]")
	}
	for i, value := range values {
		if value == nil || math.IsNaN(*value) || math.IsInf(*value, 0) || *value < 0 || *value > 100 || (i >= 2 && *value == 0) {
			return bounds, fmt.Errorf("centers must be 0..100; sizes must be greater than 0 and at most 100")
		}
		bounds[i] = *value
	}
	return bounds, nil
}

func parseLayer(data []byte) (LayerDocument, error) {
	var doc LayerDocument
	if len(data) > maxDocument {
		return doc, fmt.Errorf("document exceeds 2 MB")
	}
	fields, err := object(data, "schemaVersion", "enabled", "areas")
	if err != nil {
		return doc, err
	}
	if json.Unmarshal(fields["schemaVersion"], &doc.SchemaVersion) != nil || doc.SchemaVersion != 1 || json.Unmarshal(fields["enabled"], &doc.Enabled) != nil {
		return doc, fmt.Errorf("schemaVersion must be 1 and enabled must be a boolean")
	}
	var rows []json.RawMessage
	if json.Unmarshal(fields["areas"], &rows) != nil || rows == nil || len(rows) > 200 {
		return doc, fmt.Errorf("areas must be an array of at most 200 items")
	}
	doc.Areas = make([]Area, 0, len(rows))
	seen := map[string]bool{}
	for i, row := range rows {
		values, err := object(row, "id", "name", "href", "label", "desktop", "mobile")
		if err != nil {
			return doc, fmt.Errorf("areas[%d]: %w", i, err)
		}
		var area Area
		if json.Unmarshal(row, &area) != nil || !textValue(area.ID, 128, false) || strings.TrimSpace(area.ID) == "" || seen[area.ID] ||
			!textValue(area.Name, 512, false) || !validHref(area.Href) {
			return doc, fmt.Errorf("areas[%d]: invalid or duplicate id, name or href", i)
		}
		seen[area.ID] = true
		if _, err := object(values["label"], "en", "ru", "he"); err != nil {
			return doc, fmt.Errorf("areas[%d].label: %w", i, err)
		}
		for _, label := range []string{area.Label.EN, area.Label.RU, area.Label.HE} {
			if !textValue(label, 2048, true) {
				return doc, fmt.Errorf("areas[%d]: invalid label", i)
			}
		}
		if area.Desktop, err = parseBounds(values["desktop"]); err != nil {
			return doc, fmt.Errorf("areas[%d].desktop: %w", i, err)
		}
		if area.Mobile, err = parseBounds(values["mobile"]); err != nil {
			return doc, fmt.Errorf("areas[%d].mobile: %w", i, err)
		}
		doc.Areas = append(doc.Areas, area)
	}
	return doc, nil
}
