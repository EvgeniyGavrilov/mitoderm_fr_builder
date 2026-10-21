package agent

import (
	"context"
	"mitoderm.local/service/internal/promptcontext"
)

// Вложение ссылается на единственный управляемый оригинал, без копий в контексте.
func (s *Service) managedImages(ctx context.Context, prepared *promptcontext.Prepared, records map[string]string) ([]string, error) {
	paths := []string{}
	for _, file := range prepared.Files {
		path, ok := records[file.ID]
		if !ok {
			continue
		}
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		if _, err := s.images.Content(file.ID); err != nil {
			return nil, err
		}
		paths = append(paths, path)
	}
	return paths, nil
}
