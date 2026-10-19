// Package promptcontext собирает сообщение и снимки внешних источников до запуска агента.
package promptcontext

import "context"

const (
	Text     = "text"
	Function = "function"
)

// Document — снимок редактора. Не содержит токенов или исполняемого кода.
type Document struct {
	Text  string `json:"text"`
	Chips []Chip `json:"chips"`
}
type Chip struct {
	ID          string `json:"id"`
	Type        string `json:"type"`
	Enabled     bool   `json:"enabled"`
	Text        string `json:"text,omitempty"`
	Description string `json:"description,omitempty"`
	Source      Source `json:"source,omitempty"`
}

// Source — сохраняемое описание источника. Настоящую авторизацию разрешает сервер.
type Source struct {
	Provider     string `json:"provider,omitempty"`
	ConnectionID string `json:"connectionId,omitempty"`
	URL          string `json:"url,omitempty"`
}

// Resolver получает данные при отправке. Текущий этап поддерживает текстовые результаты.
type Resolver func(context.Context) (string, error)

// Registry принадлежит одному пользователю; вызывающий код создает его из проверенных
// сохраненных описаний. Нельзя принимать реализации функций из HTTP или хранить их в JSON.
type Registry map[string]Resolver
type File struct {
	ID   string
	Path string
}
type Prepared struct {
	Prompt    string
	Directory string
	Files     []File
}
