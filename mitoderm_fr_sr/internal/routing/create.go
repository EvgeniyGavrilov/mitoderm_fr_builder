package routing

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io/fs"
	"mitoderm.local/service/internal/agentcontext"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"path"
	"strings"
)

type createRequest struct {
	ParentID         string `json:"parentId"`
	Path             string `json:"path"`
	PageName         string `json:"pageName"`
	Preset           string `json:"preset"`
	ExpectedRevision string `json:"expectedRevision"`
}
type creation struct {
	snapshot
	RouteID string `json:"routeId"`
	PageID  string `json:"pageId"`
}

// Every path comes from the project map; the client only chooses a preset key and entity name.
func noSymlinks(root *os.Root, name string) error {
	current := ""
	for _, part := range strings.Split(name, "/") {
		current = path.Join(current, part)
		info, err := root.Lstat(current)
		if err != nil {
			return err
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return fmt.Errorf("Путь не должен содержать symlink: %s", current)
		}
	}
	return nil
}
func pagePreset(root *os.Root, config projectconfig.Config, id string) (map[string][]byte, error) {
	if err := noSymlinks(root, config.Paths.PageTemplate); err != nil {
		return nil, err
	}
	template, err := root.OpenRoot(config.Paths.PageTemplate)
	if err != nil {
		return nil, err
	}
	defer template.Close()
	files := map[string][]byte{}
	err = fs.WalkDir(template.FS(), ".", func(name string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.Type()&fs.ModeSymlink != 0 {
			return fmt.Errorf("Symlink в пресете страницы: %s", name)
		}
		if entry.IsDir() {
			return nil
		}
		if !entry.Type().IsRegular() {
			return fmt.Errorf("Некорректный файл пресета: %s", name)
		}
		data, err := template.ReadFile(name)
		if err != nil {
			return err
		}
		files[name] = data
		return nil
	})
	if err != nil {
		return nil, err
	}
	var identity map[string]any
	if json.Unmarshal(files[config.EntityFiles.Identity], &identity) != nil || identity == nil {
		return nil, fmt.Errorf("В пресете нет паспорта страницы")
	}
	identity["id"] = id
	identity["name"] = id
	data, _ := json.MarshalIndent(identity, "", "  ")
	var entity projectconfig.Entity
	if err = json.Unmarshal(data, &entity); err != nil {
		return nil, err
	}
	if err = entity.Validate(); err != nil {
		return nil, err
	}
	if entity.Kind != "page" || entity.RecommendedVersion != "v1" || len(entity.Versions) != 1 || entity.Versions[0] != "v1" {
		return nil, fmt.Errorf("Пресет должен описывать новую страницу v1")
	}
	files[config.EntityFiles.Identity] = append(data, '\n')
	var version projectconfig.Version
	if err = json.Unmarshal(files[path.Join("v1", config.EntityFiles.VersionManifest)], &version); err != nil {
		return nil, err
	}
	if err = version.Validate(entity); err != nil {
		return nil, err
	}
	for _, required := range []string{"index.ts", path.Join("v1", version.Entry), path.Join("v1", config.EntityFiles.Composition)} {
		if _, ok := files[required]; !ok {
			return nil, fmt.Errorf("Отсутствует файл пресета: %s", required)
		}
	}
	context := path.Join("v1", config.EntityFiles.AgentContext)
	files[context], err = agentcontext.RebindFor(config, projectconfig.PageKind, files[context], id, "v1")
	return files, err
}
func insertRoute(nodes []map[string]json.RawMessage, parent string, added map[string]json.RawMessage) (bool, error) {
	for _, node := range nodes {
		var id, p string
		var index bool
		json.Unmarshal(node["id"], &id)
		json.Unmarshal(node["path"], &p)
		json.Unmarshal(node["index"], &index)
		if id == parent {
			if index || p == "*" {
				return false, fmt.Errorf("Index и wildcard не могут иметь дочерние маршруты")
			}
			var children []map[string]json.RawMessage
			if raw, ok := node["children"]; ok {
				if err := json.Unmarshal(raw, &children); err != nil {
					return false, err
				}
			}
			children = append(children, added)
			node["children"], _ = json.Marshal(children)
			return true, nil
		}
		if raw, ok := node["children"]; ok {
			var children []map[string]json.RawMessage
			if err := json.Unmarshal(raw, &children); err != nil {
				return false, err
			}
			found, err := insertRoute(children, parent, added)
			if err != nil {
				return false, err
			}
			if found {
				node["children"], _ = json.Marshal(children)
				return true, nil
			}
		}
	}
	return false, nil
}

// Prepare everything before publication. A failed routes commit removes only the newly created page.
// Called under routeMu, shared with route edits and page assignments.
func createPageRoute(root *os.Root, config projectconfig.Config, current snapshot, request createRequest) (creation, error) {
	if request.ExpectedRevision != current.Revision {
		return creation{}, errConflict
	}
	if request.Preset != "page" || !namePattern.MatchString(request.PageName) || !pathPattern.MatchString(request.Path) || strings.HasPrefix(request.Path, "/") {
		return creation{}, fmt.Errorf("Выберите пресет страницы, корректное имя и относительный путь")
	}
	var nodes []map[string]json.RawMessage
	if err := json.Unmarshal(current.Routes, &nodes); err != nil {
		return creation{}, err
	}
	var nonce [16]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		return creation{}, err
	}
	routeID := "route-" + hex.EncodeToString(nonce[:])
	raw := func(s string) json.RawMessage { b, _ := json.Marshal(s); return b }
	added := map[string]json.RawMessage{"id": raw(routeID), "label": raw(request.PageName), "pageId": raw(request.PageName), "version": raw("v1")}
	if request.Path == "" {
		added["index"] = json.RawMessage("true")
	} else {
		added["path"] = raw(request.Path)
	}
	if request.ParentID == "" {
		nodes = append(nodes, added)
	} else {
		found, err := insertRoute(nodes, request.ParentID, added)
		if err != nil {
			return creation{}, err
		}
		if !found {
			return creation{}, fmt.Errorf("Родительский маршрут не найден")
		}
	}
	data, err := json.MarshalIndent(nodes, "", "  ")
	if err != nil {
		return creation{}, err
	}
	if err = validate(data); err != nil {
		return creation{}, err
	}
	if err = noSymlinks(root, config.Paths.PagesRoot); err != nil {
		return creation{}, err
	}
	// Shared identity catalog: page IDs must not collide with component IDs either.
	for _, directory := range []string{config.Paths.PagesRoot, config.Paths.ComponentsRoot} {
		if _, err := root.Lstat(directory); os.IsNotExist(err) {
			continue
		}
		if err = noSymlinks(root, directory); err != nil {
			return creation{}, err
		}
		entries, err := fs.ReadDir(root.FS(), directory)
		if err != nil {
			return creation{}, err
		}
		for _, entry := range entries {
			if strings.EqualFold(entry.Name(), request.PageName) {
				return creation{}, fmt.Errorf("Имя %s уже используется", request.PageName)
			}
		}
	}
	files, err := pagePreset(root, config, request.PageName)
	if err != nil {
		return creation{}, err
	}
	stage := path.Join(config.Paths.PagesRoot, ".route-"+hex.EncodeToString(nonce[:]))
	if err = root.Mkdir(stage, 0755); err != nil {
		return creation{}, err
	}
	defer root.RemoveAll(stage)
	for name, content := range files {
		target := path.Join(stage, name)
		if err = root.MkdirAll(path.Dir(target), 0755); err != nil {
			return creation{}, err
		}
		f, err := root.OpenFile(target, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
		if err != nil {
			return creation{}, err
		}
		_, writeErr := f.Write(content)
		closeErr := f.Close()
		if writeErr != nil {
			return creation{}, writeErr
		}
		if closeErr != nil {
			return creation{}, closeErr
		}
	}
	destination := path.Join(config.Paths.PagesRoot, request.PageName)
	// Reserve the destination without overwriting an existing page.
	if err = root.Mkdir(destination, 0755); err != nil {
		return creation{}, err
	}
	if err = root.Rename(stage, destination); err != nil {
		root.Remove(destination)
		return creation{}, err
	}
	saved, err := commit(root, config.Paths.Routes, current, data)
	if err != nil {
		if rollback := root.RemoveAll(destination); rollback != nil {
			return creation{}, fmt.Errorf("%w; не удалось убрать созданную страницу: %v", err, rollback)
		}
		return creation{}, err
	}
	return creation{snapshot: saved, RouteID: routeID, PageID: request.PageName}, nil
}
