// Package agentcontext хранит инструкции агенту отдельно для каждой версии компонента.
package agentcontext

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"strings"
	"unicode/utf8"
)

// Context — JSON на диске. Пути и идентификаторы формирует сервер, prompts вводит редактор.
type Context struct {
	Kind          string   `json:"kind,omitempty"`
	EntityID      string   `json:"entityId,omitempty"`
	EntityPath    string   `json:"entityPath,omitempty"`
	ComponentID   string   `json:"componentId,omitempty"`
	Version       string   `json:"version"`
	ComponentPath string   `json:"componentPath,omitempty"`
	GuidelinePath string   `json:"guidelinePath"`
	Prompts       []string `json:"prompts"`
}

// Response возвращает снимок и ревизию для защиты от перезаписи чужих изменений.
type Response struct {
	Context  Context `json:"context"`
	Revision string  `json:"revision"`
}

func defaultContext(id, version string) Context {
	return Context{ComponentID: id, Version: version, ComponentPath: id + "/" + version, GuidelinePath: "src/app/components/GUIDELINES.md", Prompts: []string{}}
}
func revision(data []byte) string {
	hash := sha256.Sum256(data)
	return hex.EncodeToString(hash[:])
}

// validatePrompts не изменяет текст автоматически: результат совпадает с вводом клиента.
func validatePrompts(prompts []string) error {
	if prompts == nil || len(prompts) > 30 {
		return fmt.Errorf("prompts должен быть массивом, максимум 30 элементов")
	}
	seen := make(map[string]bool)
	for _, prompt := range prompts {
		key := strings.TrimSpace(prompt)
		if key == "" || !utf8.ValidString(prompt) || utf8.RuneCountInString(prompt) > 2000 {
			return fmt.Errorf("Промпт должен содержать от 1 до 2000 символов")
		}
		if seen[key] {
			return fmt.Errorf("Промпты не должны повторяться")
		}
		seen[key] = true
	}
	return nil
}
