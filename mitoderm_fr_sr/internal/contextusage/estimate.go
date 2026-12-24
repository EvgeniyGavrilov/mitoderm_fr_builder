// Package contextusage estimates source size without invoking a language model.
package contextusage

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	_ "golang.org/x/image/webp"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"math"
	"time"
)

// Image counts use a published reference policy, NOT the unknown Codex auto policy.
// https://developers.openai.com/api/docs/guides/images-vision
// Cache version changes whenever the counting policy changes.
const Method = "utf8/3 + gpt-5.4-high-reference-v1"

type Estimate struct {
	Tokens            int64     `json:"tokens"`
	TextTokens        int64     `json:"textTokens"`
	ImageTokens       int64     `json:"imageTokens"`
	Approximate       bool      `json:"approximate"`
	Incomplete        bool      `json:"incomplete"`
	Method            string    `json:"method"`
	CalculatedAt      time.Time `json:"calculatedAt"`
	PreparationTokens int64     `json:"preparationTokens"`
}

func Text(text string) int64 { return int64((len([]byte(text)) + 2) / 3) }
func New() *Estimate {
	return &Estimate{Approximate: true, Method: Method, CalculatedAt: time.Now().UTC()}
}

// Reference high detail: fit 2048px, 2500 32px patches, 1.2 multiplier.
func ImageTokens(width, height int) int64 {
	if width < 1 || height < 1 {
		return 0
	}
	w, h := float64(width), float64(height)
	scale := math.Min(1, 2048/math.Max(w, h))
	w = math.Round(w * scale)
	h = math.Round(h * scale)
	patches := math.Ceil(w/32) * math.Ceil(h/32)
	if patches > 2500 {
		scale = math.Sqrt(2500 * 32 * 32 / (w * h))
		w *= scale
		h *= scale
		scale = math.Min(math.Floor(w/32)/(w/32), math.Floor(h/32)/(h/32))
		w = math.Floor(w * scale)
		h = math.Floor(h * scale)
		patches = math.Ceil(w/32) * math.Ceil(h/32)
	}
	return int64(math.Ceil(patches * 1.2))
}
func Media(data []byte, metadata string) *Estimate {
	e := New()
	e.TextTokens = Text(metadata)
	config, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		e.Incomplete = true
	} else {
		e.ImageTokens = ImageTokens(config.Width, config.Height)
	}
	e.Tokens = e.TextTokens + e.ImageTokens
	return e
}

// Strip image payloads before counting text: base64 is NOT model text input.
func Figma(data string) *Estimate {
	e := New()
	var value any
	if json.Unmarshal([]byte(data), &value) != nil {
		e.TextTokens = Text(data)
		e.Tokens = e.TextTokens
		return e
	}
	var walk func(any)
	walk = func(v any) {
		switch node := v.(type) {
		case map[string]any:
			if node["type"] == "image" {
				encoded, _ := node["data"].(string)
				decoded, err := base64.StdEncoding.DecodeString(encoded)
				if err != nil {
					e.Incomplete = true
				} else {
					img := Media(decoded, "")
					e.ImageTokens += img.ImageTokens
					e.Incomplete = e.Incomplete || img.Incomplete
				}
				delete(node, "data")
				node["localPath"] = "<prepared-image>"
			}
			for _, child := range node {
				walk(child)
			}
		case []any:
			for _, child := range node {
				walk(child)
			}
		}
	}
	walk(value)
	clean, _ := json.Marshal(value)
	e.TextTokens = Text(string(clean))
	e.Tokens = e.TextTokens + e.ImageTokens
	return e
}
