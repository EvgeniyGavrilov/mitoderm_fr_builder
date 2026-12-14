package agent

import (
	"context"
	"crypto/sha256"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"

	"mitoderm.local/service/internal/promptcontext"
)

var figmaKey = regexp.MustCompile(`\[((?:figma_|image_)[A-Za-z0-9_-]+)\]`)

// Разрешаем ключи только из личного каталога сервера. Браузер не задает функции,
// account/email, пути файлов или параметры подключения при отправке сообщения.
func (s *Service) prepareFigma(ctx context.Context, text string) (promptcontext.Prepared, error) {
	matches := figmaKey.FindAllStringSubmatch(text, -1)
	if len(matches) == 0 {
		return promptcontext.Prepared{Prompt: text}, nil
	}
	if s.sources == nil {
		return promptcontext.Prepared{}, fmt.Errorf("Figma sources unavailable")
	}
	records, err := s.sources.List()
	if err != nil {
		return promptcontext.Prepared{}, err
	}
	known := map[string]bool{}
	document := promptcontext.Document{Text: text}
	registry := promptcontext.Registry{}
	var resultMu sync.Mutex
	results := map[string]string{}
	for _, record := range records {
		known[record.ID] = true
		document.Chips = append(document.Chips, promptcontext.Chip{ID: record.ID, Type: promptcontext.Function, Enabled: true, Description: "Figma mockup — " + record.Name + "\n" + record.Description, Source: promptcontext.Source{Provider: "Figma MCP", ConnectionID: record.ConnectionID, URL: record.URL}})
		id := record.ID
		registry[id] = func(ctx context.Context) (string, error) {
			data, err := s.sources.Resolve(ctx, id)
			if err == nil {
				resultMu.Lock()
				results[id] = data
				resultMu.Unlock()
			}
			return data, err
		}
	}
	imageRecords := map[string]string{}
	if s.images != nil {
		records, err := s.images.List()
		if err != nil {
			return promptcontext.Prepared{}, err
		}
		for _, record := range records {
			known[record.ID] = true
			document.Chips = append(document.Chips, promptcontext.Chip{ID: record.ID, Type: promptcontext.Function, Enabled: true, Description: "Медиафайл — " + record.Name + "\n" + record.Description + "\nИспользуй localPath как путь к файлу. Если файл требуется сайту, скопируй его в ресурсы проекта рядом с реализацией и подключи оттуда; не используй личный путь профиля в исходниках сайта.", Source: promptcontext.Source{Provider: "Local image", URL: record.URL}})
			id := record.ID
			if !strings.HasPrefix(record.Mime, "video/") {
				imageRecords[id] = filepath.Join(s.home, record.File)
			}
			registry[id] = func(ctx context.Context) (string, error) { return s.images.Resolve(ctx, id) }
		}
	}
	for _, match := range matches {
		if !known[match[1]] {
			return promptcontext.Prepared{}, fmt.Errorf("Источник %s не найден в вашем каталоге", match[1])
		}
	}
	// Папка доступна sandbox агента, а имя владельца не раскрывает email.
	owner := sha256.Sum256([]byte(s.home))
	builder := promptcontext.Builder{Directory: filepath.Join(s.workspace, ".agent-context", fmt.Sprintf("%x", owner[:16])), Concurrency: 3, MaxResultBytes: 16 << 20}
	prepared, err := builder.Prepare(ctx, document, registry)
	if err != nil {
		return prepared, err
	}
	// Вложение добавляется только для реально использованных chips.
	usedImages, err := s.managedImages(ctx, &prepared, imageRecords)
	if err != nil {
		_ = os.RemoveAll(prepared.Directory)
		return promptcontext.Prepared{}, err
	}
	images, err := saveFigmaImages(&prepared, results)
	if err != nil {
		_ = os.RemoveAll(prepared.Directory)
		return promptcontext.Prepared{}, err
	}
	// Перечень image-вложений идет отдельно от текстовых файлов контекста.
	for _, path := range append(images, usedImages...) {
		prepared.Files = append(prepared.Files, promptcontext.File{ID: "image", Path: path})
	}
	return prepared, nil
}
