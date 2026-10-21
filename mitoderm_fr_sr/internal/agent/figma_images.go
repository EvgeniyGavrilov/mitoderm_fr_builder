package agent

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"mitoderm.local/service/internal/promptcontext"
	"os"
	"path/filepath"
	"strings"
)

// Сохраняем image content из MCP как локальные вложения. URL не скачиваем:
// внешний сервер не может направить Go к произвольному адресу внутри сети.
func saveFigmaImages(prepared *promptcontext.Prepared, results map[string]string) ([]string, error) {
	images := []string{}
	for _, file := range prepared.Files {
		if _, ok := results[file.ID]; !ok {
			continue
		}
		var tools map[string]struct {
			Content []struct {
				Type string `json:"type"`
				Data string `json:"data"`
				Mime string `json:"mimeType"`
			} `json:"content"`
		}
		if err := json.Unmarshal([]byte(results[file.ID]), &tools); err != nil {
			return nil, fmt.Errorf("invalid Figma result for %s", file.ID)
		}
		var sanitized map[string]any
		_ = json.Unmarshal([]byte(results[file.ID]), &sanitized)
		index := 0
		var references strings.Builder
		// Порядок инструментов фиксирован, а не зависит от порядка обхода map.
		for _, name := range []string{"get_design_context", "get_screenshot", "get_metadata", "get_variable_defs"} {
			for contentIndex, content := range tools[name].Content {
				if content.Type != "image" {
					continue
				}
				extension := map[string]string{"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}[content.Mime]
				if extension == "" {
					return nil, fmt.Errorf("unsupported Figma image type")
				}
				if base64.StdEncoding.DecodedLen(len(content.Data)) > 10<<20 {
					return nil, fmt.Errorf("Figma image exceeds limit")
				}
				data, err := base64.StdEncoding.DecodeString(content.Data)
				if err != nil || len(data) == 0 {
					return nil, fmt.Errorf("invalid Figma image")
				}
				path := filepath.Join(prepared.Directory, fmt.Sprintf("%s-%d.%s", file.ID, index, extension))
				index++
				if err = os.WriteFile(path, data, 0600); err != nil {
					return nil, err
				}
				images = append(images, path)
				// В текстовом контексте оставляем путь, а не мегабайты base64.
				toolObject := sanitized[name].(map[string]any)
				imageObject := toolObject["content"].([]any)[contentIndex].(map[string]any)
				delete(imageObject, "data")
				imageObject["localPath"] = path
				fmt.Fprintf(&references, "\nИзображение этого источника: %s\n", path)
			}
		}
		if _, hasScreenshot := tools["get_screenshot"]; hasScreenshot {
			found := false
			for _, part := range tools["get_screenshot"].Content {
				if part.Type == "image" {
					found = true
				}
			}
			if !found {
				return nil, fmt.Errorf("Figma не вернула изображение скриншота; отключите скриншот или повторите запрос")
			}
		}
		if references.Len() > 0 {
			text, err := os.ReadFile(file.Path)
			if err != nil {
				return nil, err
			}
			encoded, err := json.Marshal(sanitized)
			if err != nil {
				return nil, err
			}
			updated := strings.Replace(string(text), results[file.ID], string(encoded), 1) + references.String()
			if err = os.WriteFile(file.Path, []byte(updated), 0600); err != nil {
				return nil, err
			}
			continue
		}
	}
	return images, nil
}
