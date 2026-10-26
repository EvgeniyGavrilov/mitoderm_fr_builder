package routing

import (
	"encoding/json"
	"fmt"
	"io"
	"mitoderm.local/service/internal/entityversion"
	"mitoderm.local/service/internal/projectconfig"
	"net/http"
	"os"
)

// ActivatePageVersion меняет только версию страницы у указанного маршрута.
// Сравнение исходного назначения защищает изменения пользователя за время работы агента.
func ActivatePageVersion(frontend, routeID, pageID, source, target string) error {
	routeMu.Lock()
	defer routeMu.Unlock()
	_, err := assignPage(frontend, routeID, pageID, target, "", pageID, source)
	return err
}
func assignPage(frontend, routeID, pageID, version, expectedRevision, expectedPage, expectedVersion string) (snapshot, error) {
	config, err := projectconfig.Load(frontend)
	if err != nil {
		return snapshot{}, err
	}
	passport, err := entityversion.New(frontend).Read(projectconfig.PageKind, pageID)
	if err != nil {
		return snapshot{}, err
	}
	found := false
	for _, v := range passport.Versions {
		found = found || v == version
	}
	if !found {
		return snapshot{}, fmt.Errorf("page version not published")
	}
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return snapshot{}, err
	}
	defer root.Close()
	current, err := read(root, config.Paths.Routes)
	if err != nil {
		return snapshot{}, err
	}
	if expectedRevision != "" && current.Revision != expectedRevision {
		return snapshot{}, errConflict
	}
	var nodes []map[string]json.RawMessage
	if err = json.Unmarshal(current.Routes, &nodes); err != nil {
		return snapshot{}, err
	}
	var visit func([]map[string]json.RawMessage) (bool, error)
	visit = func(nodes []map[string]json.RawMessage) (bool, error) {
		for _, node := range nodes {
			var id string
			_ = json.Unmarshal(node["id"], &id)
			if id == routeID {
				var old, oldVersion, layout string
				_ = json.Unmarshal(node["pageId"], &old)
				_ = json.Unmarshal(node["version"], &oldVersion)
				_ = json.Unmarshal(node["layoutId"], &layout)
				if layout != "" {
					return false, fmt.Errorf("cannot assign a page to layout")
				}
				if expectedPage != "" {
					if old != expectedPage {
						return false, errConflict
					}
					if oldVersion == "" {
						oldVersion = passport.RecommendedVersion
					}
					if oldVersion != expectedVersion {
						return false, errConflict
					}
				}
				node["pageId"], _ = json.Marshal(pageID)
				node["version"], _ = json.Marshal(version)
				return true, nil
			}
			if raw, ok := node["children"]; ok {
				var children []map[string]json.RawMessage
				if err := json.Unmarshal(raw, &children); err != nil {
					return false, err
				}
				found, err := visit(children)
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
	found, err = visit(nodes)
	if err != nil {
		return snapshot{}, err
	}
	if !found {
		return snapshot{}, fmt.Errorf("route not found")
	}
	data, err := json.MarshalIndent(nodes, "", "  ")
	if err != nil {
		return snapshot{}, err
	}
	if err = validate(data); err != nil {
		return snapshot{}, err
	}
	return commit(root, config.Paths.Routes, current, data)
}

// AssignPageHTTP отделён от редактирования path; тело не содержит файловых путей.
func (h *Handler) AssignPageHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != "PATCH" {
		w.Header().Set("Allow", "PATCH")
		http.Error(w, "Use PATCH", 405)
		return
	}
	var request struct {
		RouteID          string `json:"routeId"`
		PageID           string `json:"pageId"`
		Version          string `json:"version"`
		ExpectedRevision string `json:"expectedRevision"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&request) != nil || decoder.Decode(new(any)) != io.EOF || request.ExpectedRevision == "" {
		http.Error(w, "Invalid assignment", 400)
		return
	}
	routeMu.Lock()
	defer routeMu.Unlock()
	result, err := assignPage(h.root, request.RouteID, request.PageID, request.Version, request.ExpectedRevision, "", "")
	if err != nil {
		http.Error(w, err.Error(), 409)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(result)
}
