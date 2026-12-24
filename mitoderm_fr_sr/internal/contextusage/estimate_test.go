package contextusage

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/png"
	"testing"
)

func TestImageReferencePolicyAndBase64Exclusion(t *testing.T) {
	if got := ImageTokens(1024, 1024); got != 1229 {
		t.Fatal(got)
	}
	if got := ImageTokens(2048, 2048); got != 3000 {
		t.Fatal(got)
	}
	var data bytes.Buffer
	if err := png.Encode(&data, image.NewRGBA(image.Rect(0, 0, 1024, 1024))); err != nil {
		t.Fatal(err)
	}
	raw, _ := json.Marshal(map[string]any{"get_screenshot": map[string]any{"content": []any{map[string]any{"type": "image", "mimeType": "image/png", "data": base64.StdEncoding.EncodeToString(data.Bytes())}}}})
	e := Figma(string(raw))
	if e.ImageTokens != 1229 || e.TextTokens > 100 || e.Tokens != e.TextTokens+1229 || e.Incomplete || e.PreparationTokens != 0 {
		t.Fatal(e)
	}
}
func TestUnsupportedMediaIsNotReportedAsKnownZero(t *testing.T) {
	e := Media([]byte("video"), "clip")
	if !e.Incomplete || e.TextTokens == 0 || !e.Approximate {
		t.Fatal(e)
	}
}
