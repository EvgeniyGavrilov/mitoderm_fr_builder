package componentbuilder

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"

	"mitoderm.local/service/internal/projectconfig"
)

// PlacementHTTP changes one page slot; component files and other placements are untouched.
func (h *Handler) PlacementHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPatch && r.Method != http.MethodDelete {
		w.Header().Set("Allow", "PATCH, DELETE")
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	var request struct {
		ComponentID    string          `json:"componentId"`
		Placement      PlacementTarget `json:"placement"`
		ExpectedHidden *bool           `json:"expectedHidden"`
		Hidden         *bool           `json:"hidden,omitempty"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&request) != nil || decoder.Decode(new(any)) != io.EOF || request.ComponentID == "" || request.Placement.BlockKey == "" || request.Placement.ExpectedVersion == nil || request.ExpectedHidden == nil ||
		(r.Method == http.MethodPatch && request.Hidden == nil) || (r.Method == http.MethodDelete && request.Hidden != nil) {
		http.Error(w, "Invalid placement request", http.StatusBadRequest)
		return
	}
	if err := changePlacement(h.root, request.Placement, request.ComponentID, *request.ExpectedHidden, request.Hidden); err != nil {
		http.Error(w, err.Error(), http.StatusConflict)
		return
	}
	result := map[string]any{"sourceFile": request.Placement.SourceFile, "blockKey": request.Placement.BlockKey, "componentId": request.ComponentID}
	if request.Hidden != nil {
		result["hidden"] = *request.Hidden
	} else {
		result["deleted"] = true
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(result)
}

// A nil hidden value removes the slot. Compare saved version and visibility before writing.
func changePlacement(frontend string, target PlacementTarget, id string, expectedHidden bool, hidden *bool) error {
	renameMu.Lock()
	defer renameMu.Unlock()
	config, err := projectconfig.Load(frontend)
	if err != nil {
		return err
	}
	if err = validateListPath(target.SourceFile, config); err != nil {
		return err
	}
	if !strings.HasPrefix(target.SourceFile, config.Paths.PagesRoot+"/") {
		return fmt.Errorf("sourceFile must belong to a page")
	}
	before, err := readList(frontend, target.SourceFile)
	if err != nil {
		return err
	}
	var blocks []map[string]json.RawMessage
	if err = json.Unmarshal(before, &blocks); err != nil {
		return err
	}
	match := -1
	for i, block := range blocks {
		var key string
		_ = json.Unmarshal(block["key"], &key)
		if key != target.BlockKey {
			continue
		}
		if match != -1 {
			return fmt.Errorf("ambiguous block key")
		}
		match = i
	}
	if match == -1 {
		return fmt.Errorf("block no longer exists")
	}
	block := blocks[match]
	var component, version string
	var currentHidden bool
	if err = json.Unmarshal(block["componentId"], &component); err != nil {
		return err
	}
	if value, ok := block["version"]; ok {
		if err = json.Unmarshal(value, &version); err != nil {
			return err
		}
	}
	if value, ok := block["hidden"]; ok {
		if err = json.Unmarshal(value, &currentHidden); err != nil {
			return err
		}
	}
	if component != id || target.ExpectedVersion == nil || version != *target.ExpectedVersion || currentHidden != expectedHidden {
		return fmt.Errorf("block changed; reload the page and try again")
	}
	if hidden == nil {
		blocks = append(blocks[:match], blocks[match+1:]...)
	} else {
		block["hidden"], _ = json.Marshal(*hidden)
	}
	next, err := json.MarshalIndent(blocks, "", "  ")
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return err
	}
	defer root.Close()
	if err = checkNoSymlinks(root, target.SourceFile); err != nil {
		return err
	}
	current, err := root.ReadFile(target.SourceFile)
	if err != nil {
		return err
	}
	if !bytes.Equal(current, before) {
		return fmt.Errorf("composition changed during update")
	}
	return replace(root, target.SourceFile, append(next, '\n'))
}
