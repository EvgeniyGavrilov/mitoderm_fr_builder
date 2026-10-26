// Package routing сохраняет подписи и пути существующих маршрутов.
package routing

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

var routeMu sync.Mutex

var errConflict = errors.New("Routes changed. Close the form and open it again")

type snapshot struct {
	Revision string          `json:"revision"`
	Routes   json.RawMessage `json:"routes"`
}
type update struct {
	RouteID          string `json:"routeId"`
	Label            string `json:"label"`
	Path             string `json:"path"`
	ExpectedRevision string `json:"expectedRevision"`
}

func revision(data []byte) string { sum := sha256.Sum256(data); return hex.EncodeToString(sum[:]) }

// Имя файла задано сервером; браузер не передаёт файловые пути.
func read(root *os.Root, configPath string) (snapshot, error) {
	// Проверяем каждый сегмент: ссылка на родительскую папку тоже меняет цель записи.
	parts := strings.Split(configPath, "/")
	for i := range parts {
		info, err := root.Lstat(strings.Join(parts[:i+1], "/"))
		if err != nil {
			return snapshot{}, err
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return snapshot{}, fmt.Errorf("Routes path cannot contain symlinks")
		}
	}
	info, err := root.Lstat(configPath)
	if err != nil {
		return snapshot{}, err
	}
	if !info.Mode().IsRegular() {
		return snapshot{}, fmt.Errorf("Routes must be a regular file")
	}
	data, err := root.ReadFile(configPath)
	if err != nil {
		return snapshot{}, err
	}
	if !json.Valid(data) {
		return snapshot{}, fmt.Errorf("Invalid routes JSON")
	}
	return snapshot{Revision: revision(data), Routes: data}, nil
}

// Изменяем только поля найденного узла. Незнакомые поля и соседние записи сохраняются.
func edit(nodes []map[string]json.RawMessage, request update) (bool, error) {
	for _, node := range nodes {
		var id string
		_ = json.Unmarshal(node["id"], &id)
		if id == request.RouteID {
			var oldPath, layout string
			_ = json.Unmarshal(node["path"], &oldPath)
			_ = json.Unmarshal(node["layoutId"], &layout)
			if layout != "" && oldPath != request.Path {
				return false, fmt.Errorf("Layout path cannot be changed")
			}
			if fmt.Sprint(parameters(oldPath)) != fmt.Sprint(parameters(request.Path)) {
				return false, fmt.Errorf("Keep existing route parameter names")
			}
			node["label"], _ = json.Marshal(request.Label)
			if request.Path == "" {
				delete(node, "path")
				node["index"] = json.RawMessage("true")
			} else {
				delete(node, "index")
				node["path"], _ = json.Marshal(request.Path)
			}
			return true, nil
		}
		if children, ok := node["children"]; ok {
			var nested []map[string]json.RawMessage
			if err := json.Unmarshal(children, &nested); err != nil {
				return false, err
			}
			found, err := edit(nested, request)
			if err != nil {
				return false, err
			}
			if found {
				node["children"], _ = json.Marshal(nested)
				return true, nil
			}
		}
	}
	return false, nil
}

func save(root *os.Root, configPath string, current snapshot, request update) (snapshot, error) {
	if current.Revision != request.ExpectedRevision {
		return snapshot{}, errConflict
	}
	var nodes []map[string]json.RawMessage
	if err := json.Unmarshal(current.Routes, &nodes); err != nil {
		return snapshot{}, err
	}
	found, err := edit(nodes, request)
	if err != nil {
		return snapshot{}, err
	}
	if !found {
		return snapshot{}, fmt.Errorf("Route not found")
	}
	data, err := json.MarshalIndent(nodes, "", "  ")
	if err != nil {
		return snapshot{}, err
	}
	if err = validate(data); err != nil {
		return snapshot{}, err
	}
	return commit(root, configPath, current, data)
}

func commit(root *os.Root, configPath string, current snapshot, data []byte) (snapshot, error) {
	// Временный файл готовится рядом с JSON и публикуется одним rename.
	temporary := filepath.ToSlash(filepath.Dir(configPath)) + "/.routes-tmp"
	file, err := root.OpenFile(temporary, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0644)
	if err != nil {
		return snapshot{}, err
	}
	defer root.Remove(temporary)
	_, writeErr := file.Write(append(data, '\n'))
	closeErr := file.Close()
	if err = errors.Join(writeErr, closeErr); err != nil {
		return snapshot{}, err
	}
	latest, err := read(root, configPath)
	if err != nil {
		return snapshot{}, err
	}
	if !bytes.Equal(latest.Routes, current.Routes) {
		return snapshot{}, errConflict
	}
	if err = root.Rename(temporary, configPath); err != nil {
		return snapshot{}, err
	}
	return read(root, configPath)
}
