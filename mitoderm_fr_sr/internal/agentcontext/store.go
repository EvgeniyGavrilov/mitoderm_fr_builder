package agentcontext

import (
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
)

const contextFile = "agent-context.json"

var componentPattern = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]{0,127}$`)
var versionPattern = regexp.MustCompile(`^v[1-9][0-9]*$`)

// openVersion разрешает только реальные директории, без symlink в цепочке пути.
func openVersion(frontend, id, version string) (*os.Root, error) {
	if !componentPattern.MatchString(id) || !versionPattern.MatchString(version) {
		return nil, problem{400, "Некорректный компонент или версия"}
	}
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	relative := ""
	for _, part := range []string{"src", "app", "components", id, version} {
		relative = filepath.Join(relative, part)
		info, err := root.Lstat(relative)
		if err != nil {
			return nil, err
		}
		if !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
			return nil, problem{400, "Ожидалась директория без symlink"}
		}
	}
	identity, err := root.ReadFile(filepath.Join("src", "app", "components", id, "identity.json"))
	if err != nil {
		return nil, err
	}
	var record struct {
		ID string `json:"id"`
	}
	if json.Unmarshal(identity, &record) != nil || record.ID != id {
		return nil, problem{400, "ID компонента не совпадает с identity.json"}
	}
	return root.OpenRoot(relative)
}

// read ограничивает размер даже если файл изменён вручную, вне API.
func read(root *os.Root, id, version string) (Response, error) {
	context := defaultContext(id, version)
	file, err := root.Open(contextFile)
	if errors.Is(err, os.ErrNotExist) {
		return Response{context, revision(nil)}, nil
	}
	if err != nil {
		return Response{}, err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, 65537))
	if err != nil {
		return Response{}, err
	}
	if len(data) > 65536 {
		return Response{}, fmt.Errorf("context too large")
	}
	var stored Context
	if json.Unmarshal(data, &stored) != nil {
		return Response{}, fmt.Errorf("invalid context JSON")
	}
	if stored.ComponentID != id || stored.Version != version {
		return Response{}, fmt.Errorf("context identity mismatch")
	}
	if err := validatePrompts(stored.Prompts); err != nil {
		return Response{}, err
	}
	// Производные пути всегда актуальны; произвольным путям из файла не доверяем.
	context.Prompts = stored.Prompts
	return Response{context, revision(data)}, nil
}

// write публикует готовый файл одним rename в пределах директории версии.
func write(root *os.Root, context Context) (Response, error) {
	data, err := json.MarshalIndent(context, "", "  ")
	if err != nil {
		return Response{}, err
	}
	data = append(data, '\n')
	// CreateTemp через root отсутствует; случайное имя и O_EXCL исключают перезапись.
	var file *os.File
	name := ""
	for attempt := 0; attempt < 10; attempt++ {
		name = ".agent-context-" + rand.Text() + ".tmp"
		file, err = root.OpenFile(name, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		if !errors.Is(err, os.ErrExist) {
			break
		}
	}
	if err != nil {
		return Response{}, err
	}
	defer root.Remove(name)
	_, err = file.Write(data)
	if err == nil {
		err = file.Sync()
	}
	closeErr := file.Close()
	if err != nil {
		return Response{}, err
	}
	if closeErr != nil {
		return Response{}, closeErr
	}
	if err = root.Rename(name, contextFile); err != nil {
		return Response{}, err
	}
	return Response{context, revision(data)}, nil
}

// Store отделяет HTTP и схему от физического хранения данных.
// Handler сериализует операции: для нескольких серверов потребуется транзакционный CAS в Store.
type Store interface {
	Read(id, version string) (Response, error)
	Write(context Context) (Response, error)
}

type FileStore struct{ Frontend string }

func (s *FileStore) Read(id, version string) (Response, error) {
	root, err := openVersion(s.Frontend, id, version)
	if err != nil {
		return Response{}, err
	}
	defer root.Close()
	return read(root, id, version)
}
func (s *FileStore) Write(context Context) (Response, error) {
	root, err := openVersion(s.Frontend, context.ComponentID, context.Version)
	if err != nil {
		return Response{}, err
	}
	defer root.Close()
	return write(root, context)
}
