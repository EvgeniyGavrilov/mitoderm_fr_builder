package agent

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"

	"mitoderm.local/service/internal/promptcontext"
)

// Файлы профиля могут лежать за пределами sandbox агента. В запрос попадает собственный
// снимок внутри workspace: удаление оригинала не ломает уже отправленную задачу.
func (s *Service) snapshotImages(ctx context.Context, prepared *promptcontext.Prepared, records map[string]string) ([]string, error) {
	paths := []string{}
	for _, file := range prepared.Files {
		original, ok := records[file.ID]
		if !ok {
			continue
		}
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		data, err := s.images.Content(file.ID)
		if err != nil {
			return nil, err
		}
		path := filepath.Join(prepared.Directory, filepath.Base(original))
		if err = os.WriteFile(path, data, 0600); err != nil {
			return nil, err
		}
		content, err := os.ReadFile(file.Path)
		if err != nil {
			return nil, err
		}
		sections := strings.SplitN(string(content), "\nРезультат вызова источника:\n", 2)
		if len(sections) != 2 {
			return nil, errors.New("invalid image context file")
		}
		var metadata map[string]any
		if err = json.Unmarshal([]byte(sections[1]), &metadata); err != nil {
			return nil, err
		}
		metadata["localPath"] = path
		result, err := json.MarshalIndent(metadata, "", "  ")
		if err != nil {
			return nil, err
		}
		if err = os.WriteFile(file.Path, []byte(sections[0]+"\nРезультат вызова источника:\n"+string(result)+"\n"), 0600); err != nil {
			return nil, err
		}
		paths = append(paths, path)
	}
	return paths, nil
}
