package componentbuilder

import (
	"bytes"
	"crypto/rand"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"mitoderm.local/service/internal/projectconfig"
)

const navListLimit = 2_000_000

var navVersion = regexp.MustCompile(`^v[1-9][0-9]*$`)

type navTargetRequest struct {
	ComponentID           string          `json:"componentId"`
	Placement             PlacementTarget `json:"placement"`
	Operation             string          `json:"operation"`
	ExpectedSelector      *string         `json:"expectedSelector"`
	ExpectedName          *string         `json:"expectedName"`
	ExpectedSceneSelector *string         `json:"expectedSceneSelector"`
	ItemID                string          `json:"itemId"`
	Selector              *string         `json:"selector"`
	Name                  *string         `json:"name"`
	SceneSelector         *string         `json:"sceneSelector"`
}

func navJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
func navError(w http.ResponseWriter, status int, code string) {
	navJSON(w, status, map[string]any{"error": map[string]string{"code": code}})
}

// SceneNavTargetHTTP edits one page-owned menu item or appends a new item.
// PATCH compares the previous field supplied by page JSON before replacing it.
// The caller must mount this handler behind the local editor authorization gate.
func (h *Handler) SceneNavTargetHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	var req navTargetRequest
	if r.Method != http.MethodPatch {
		w.Header().Set("Allow", "PATCH")
		navError(w, 405, "method_not_allowed")
		return
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&req) != nil || decoder.Decode(new(any)) != io.EOF {
		navError(w, 400, "invalid_request")
		return
	}
	operation := req.Operation
	if operation == "" {
		operation = "assign"
	}
	if len(req.ItemID) > 128 || (operation == "menu-scene" && req.ItemID != "") || (operation != "menu-scene" && strings.TrimSpace(req.ItemID) == "") {
		navError(w, 400, "invalid_request")
		return
	}
	switch operation {
	case "assign":
		if req.ExpectedSelector == nil || req.ExpectedName != nil || req.Name != nil || req.ExpectedSceneSelector != nil || req.SceneSelector != nil {
			navError(w, 400, "invalid_request")
			return
		}
		if req.Selector == nil || strings.TrimSpace(*req.Selector) == "" || len(*req.Selector) > 300 || !utf8.ValidString(*req.Selector) || strings.IndexFunc(*req.Selector, unicode.IsControl) >= 0 {
			navError(w, 422, "invalid_selector")
			return
		}
	case "add":
		if req.ExpectedSelector != nil || req.Selector != nil || req.ExpectedName != nil || !validNavName(req.Name) || req.ExpectedSceneSelector != nil || req.SceneSelector != nil {
			navError(w, 400, "invalid_request")
			return
		}
	case "rename":
		if req.ExpectedSelector != nil || req.Selector != nil || req.ExpectedName == nil || !validNavName(req.Name) || req.ExpectedSceneSelector != nil || req.SceneSelector != nil {
			navError(w, 400, "invalid_request")
			return
		}
	case "scene", "menu-scene":
		if req.ExpectedSelector != nil || req.Selector != nil || req.ExpectedName != nil || req.Name != nil || !validNavSceneSelector(req.ExpectedSceneSelector) || !validNavSceneSelector(req.SceneSelector) {
			navError(w, 400, "invalid_request")
			return
		}
	default:
		navError(w, 400, "invalid_request")
		return
	}
	if req.ComponentID != "SceneNavMenu" || strings.TrimSpace(req.Placement.BlockKey) == "" || len(req.Placement.BlockKey) > 256 || req.Placement.ExpectedVersion == nil || (*req.Placement.ExpectedVersion != "" && !navVersion.MatchString(*req.Placement.ExpectedVersion)) {
		navError(w, 400, "invalid_owner")
		return
	}
	// Keep the same lock order as creation/rename handlers. h.mu also guards
	// component insertion, which writes compositions without taking renameMu.
	h.mu.Lock()
	defer h.mu.Unlock()
	renameMu.Lock()
	defer renameMu.Unlock()
	config, err := projectconfig.Load(h.root)
	if err != nil {
		navError(w, 500, "storage_unavailable")
		return
	}
	source := req.Placement.SourceFile
	if validateListPath(source, config) != nil || !strings.HasPrefix(source, config.Paths.PagesRoot+"/") {
		navError(w, 400, "invalid_path")
		return
	}
	root, err := os.OpenRoot(h.root)
	if err != nil {
		navError(w, 500, "storage_unavailable")
		return
	}
	defer root.Close()
	if checkNoSymlinks(root, source) != nil {
		navError(w, 400, "invalid_path")
		return
	}
	file, err := root.Open(source)
	if err != nil {
		navError(w, 404, "placement_not_found")
		return
	}
	info, err := file.Stat()
	if err != nil || !info.Mode().IsRegular() {
		file.Close()
		navError(w, 400, "invalid_path")
		return
	}
	before, err := io.ReadAll(io.LimitReader(file, navListLimit+1))
	file.Close()
	if err != nil || len(before) > navListLimit {
		navError(w, 500, "invalid_composition")
		return
	}
	var blocks []map[string]json.RawMessage
	if json.Unmarshal(before, &blocks) != nil || blocks == nil {
		navError(w, 500, "invalid_composition")
		return
	}
	var block map[string]json.RawMessage
	for _, candidate := range blocks {
		var key string
		_ = json.Unmarshal(candidate["key"], &key)
		if key == req.Placement.BlockKey {
			if block != nil {
				navError(w, 409, "placement_conflict")
				return
			}
			block = candidate
		}
	}
	if block == nil {
		navError(w, 409, "placement_conflict")
		return
	}
	var id, version string
	if json.Unmarshal(block["componentId"], &id) != nil {
		navError(w, 500, "invalid_composition")
		return
	}
	if v, ok := block["version"]; ok && json.Unmarshal(v, &version) != nil {
		navError(w, 500, "invalid_composition")
		return
	}
	if id != req.ComponentID || version != *req.Placement.ExpectedVersion {
		navError(w, 409, "placement_conflict")
		return
	}
	var props map[string]json.RawMessage
	if json.Unmarshal(block["props"], &props) != nil || props == nil {
		navError(w, 500, "invalid_items")
		return
	}
	items := []map[string]json.RawMessage{}
	if raw, ok := props["items"]; ok && (json.Unmarshal(raw, &items) != nil || items == nil) {
		navError(w, 500, "invalid_items")
		return
	}
	ids := map[string]bool{}
	match := -1
	for i, item := range items {
		var id, name, selector, sceneSelector string
		if !navString(item["id"], &id) || strings.TrimSpace(id) == "" || len(id) > 128 || ids[id] || !navString(item["name"], &name) || !navString(item["selector"], &selector) {
			navError(w, 409, "invalid_items")
			return
		}
		if raw, ok := item["sceneSelector"]; ok && !navString(raw, &sceneSelector) {
			navError(w, 409, "invalid_items")
			return
		}
		ids[id] = true
		if id == req.ItemID {
			match = i
		}
	}
	if operation == "menu-scene" {
		currentSceneSelector := ""
		if raw, ok := props["sceneSelector"]; ok && !navString(raw, &currentSceneSelector) {
			navError(w, 409, "invalid_items")
			return
		}
		if currentSceneSelector != *req.ExpectedSceneSelector {
			navError(w, 409, "scene_selector_conflict")
			return
		}
		setNavSceneSelector(props, *req.SceneSelector)
	} else if operation == "add" {
		if ids[req.ItemID] {
			navError(w, 409, "item_conflict")
			return
		}
		id, _ := json.Marshal(req.ItemID)
		name, _ := json.Marshal(*req.Name)
		items = append(items, map[string]json.RawMessage{"id": id, "name": name, "selector": json.RawMessage(`""`)})
	} else {
		if match < 0 {
			navError(w, 409, "item_not_found")
			return
		}
		if operation == "rename" {
			var currentName string
			_ = json.Unmarshal(items[match]["name"], &currentName)
			if currentName != *req.ExpectedName {
				navError(w, 409, "name_conflict")
				return
			}
			items[match]["name"], _ = json.Marshal(*req.Name)
		} else if operation == "scene" {
			currentSceneSelector := ""
			if raw, ok := items[match]["sceneSelector"]; ok {
				_ = json.Unmarshal(raw, &currentSceneSelector)
			}
			if currentSceneSelector != *req.ExpectedSceneSelector {
				navError(w, 409, "scene_selector_conflict")
				return
			}
			setNavSceneSelector(items[match], *req.SceneSelector)
		} else {
			var currentSelector string
			_ = json.Unmarshal(items[match]["selector"], &currentSelector)
			if currentSelector != *req.ExpectedSelector {
				navError(w, 409, "selector_conflict")
				return
			}
			items[match]["selector"], _ = json.Marshal(*req.Selector)
		}
	}
	if operation != "menu-scene" {
		props["items"], _ = json.Marshal(items)
	}
	block["props"], _ = json.Marshal(props)
	next, err := json.MarshalIndent(blocks, "", "  ")
	if err != nil {
		navError(w, 500, "save_failed")
		return
	}
	next = append(next, '\n')
	if len(next) > navListLimit {
		navError(w, 413, "composition_too_large")
		return
	}
	if r.Context().Err() != nil {
		navError(w, 408, "request_cancelled")
		return
	}
	// Exclusive temp creation avoids following an existing temp-file symlink.
	temporary := path.Join(path.Dir(source), ".nav-target-"+rand.Text()+".tmp")
	output, err := root.OpenFile(temporary, os.O_CREATE|os.O_EXCL|os.O_WRONLY, info.Mode().Perm())
	if err != nil {
		navError(w, 500, "save_failed")
		return
	}
	defer root.Remove(temporary)
	_, writeErr := output.Write(next)
	syncErr := output.Sync()
	closeErr := output.Close()
	if writeErr != nil || syncErr != nil || closeErr != nil {
		navError(w, 500, "save_failed")
		return
	}
	if checkNoSymlinks(root, source) != nil {
		navError(w, 409, "composition_conflict")
		return
	}
	current, err := root.ReadFile(source)
	if err != nil || !bytes.Equal(current, before) {
		navError(w, 409, "composition_conflict")
		return
	}
	if root.Rename(temporary, source) != nil {
		navError(w, 500, "save_failed")
		return
	}
	response := map[string]any{"componentId": req.ComponentID, "sourceFile": source, "blockKey": req.Placement.BlockKey, "version": version, "itemId": req.ItemID, "operation": operation}
	if operation == "scene" || operation == "menu-scene" {
		response["sceneSelector"] = *req.SceneSelector
	} else if operation == "assign" {
		response["selector"] = *req.Selector
	} else {
		response["name"] = *req.Name
		if operation == "add" {
			response["selector"] = ""
		}
	}
	navJSON(w, 200, response)
}

func validNavName(name *string) bool {
	return name != nil && strings.TrimSpace(*name) != "" && utf8.ValidString(*name) && utf8.RuneCountInString(*name) <= 180 && strings.IndexFunc(*name, unicode.IsControl) < 0
}

func validNavSceneSelector(selector *string) bool {
	return selector != nil && len(*selector) <= 300 && utf8.ValidString(*selector) && strings.IndexFunc(*selector, unicode.IsControl) < 0
}

func setNavSceneSelector(fields map[string]json.RawMessage, selector string) {
	if strings.TrimSpace(selector) == "" {
		delete(fields, "sceneSelector")
		return
	}
	fields["sceneSelector"], _ = json.Marshal(selector)
}

// json.Unmarshal accepts null into a string; stored menu fields must be strings.
func navString(raw json.RawMessage, target *string) bool {
	return len(raw) > 0 && raw[0] == '"' && json.Unmarshal(raw, target) == nil
}
