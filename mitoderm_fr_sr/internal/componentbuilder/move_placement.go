package componentbuilder

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"slices"
	"strings"

	"mitoderm.local/service/internal/projectconfig"
)

type movePlacementRequest struct {
	ComponentID    string          `json:"componentId"`
	Placement      PlacementTarget `json:"placement"`
	ExpectedHidden *bool           `json:"expectedHidden"`
	ExpectedOrder  []string        `json:"expectedOrder"`
	Direction      string          `json:"direction"`
}

// MovePlacementHTTP swaps one page placement with its physical neighbour, including hidden slots.
func (h *Handler) MovePlacementHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPatch {
		w.Header().Set("Allow", "PATCH")
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	var request movePlacementRequest
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 65536))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&request) != nil || decoder.Decode(new(any)) != io.EOF || request.ComponentID == "" || request.Placement.SourceFile == "" || request.Placement.BlockKey == "" || request.Placement.ExpectedVersion == nil || request.ExpectedHidden == nil || len(request.ExpectedOrder) == 0 || (request.Direction != "up" && request.Direction != "down") {
		http.Error(w, "Invalid move request", http.StatusBadRequest)
		return
	}
	// Serialize with insertion as well as the shared placement mutations.
	h.mu.Lock()
	defer h.mu.Unlock()
	order, err := movePlacement(h.root, request)
	if err != nil {
		http.Error(w, err.Error(), http.StatusConflict)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"sourceFile": request.Placement.SourceFile, "blockKey": request.Placement.BlockKey, "componentId": request.ComponentID, "direction": request.Direction, "order": order})
}

func movePlacement(frontend string, request movePlacementRequest) ([]string, error) {
	renameMu.Lock()
	defer renameMu.Unlock()
	config, err := projectconfig.Load(frontend)
	if err != nil {
		return nil, err
	}
	target := request.Placement
	if err = validateListPath(target.SourceFile, config); err != nil {
		return nil, err
	}
	if !strings.HasPrefix(target.SourceFile, config.Paths.PagesRoot+"/") {
		return nil, fmt.Errorf("sourceFile must belong to a page")
	}
	before, err := readList(frontend, target.SourceFile)
	if err != nil {
		return nil, err
	}
	// Keep each entry intact, including unknown fields and large numeric props.
	var blocks []json.RawMessage
	if err = json.Unmarshal(before, &blocks); err != nil {
		return nil, err
	}
	order := make([]string, len(blocks))
	seen := make(map[string]bool, len(blocks))
	match := -1
	for i, raw := range blocks {
		var block struct {
			Key, ComponentID, Version string
			Hidden                    bool
		}
		if err = json.Unmarshal(raw, &block); err != nil {
			return nil, err
		}
		if block.Key == "" || seen[block.Key] {
			return nil, fmt.Errorf("missing or ambiguous block key")
		}
		seen[block.Key] = true
		order[i] = block.Key
		if block.Key == target.BlockKey {
			match = i
			if block.ComponentID != request.ComponentID || block.Version != *target.ExpectedVersion || block.Hidden != *request.ExpectedHidden {
				return nil, fmt.Errorf("block changed; reload the page and try again")
			}
		}
	}
	if match == -1 || !slices.Equal(order, request.ExpectedOrder) {
		return nil, fmt.Errorf("composition changed; reload the page and try again")
	}
	neighbour := match + 1
	if request.Direction == "up" {
		neighbour = match - 1
	}
	if neighbour < 0 || neighbour >= len(blocks) {
		return nil, fmt.Errorf("block is already at the page boundary")
	}
	blocks[match], blocks[neighbour] = blocks[neighbour], blocks[match]
	order[match], order[neighbour] = order[neighbour], order[match]
	next, err := json.MarshalIndent(blocks, "", "  ")
	if err != nil {
		return nil, err
	}
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	if err = checkNoSymlinks(root, target.SourceFile); err != nil {
		return nil, err
	}
	current, err := root.ReadFile(target.SourceFile)
	if err != nil {
		return nil, err
	}
	if !bytes.Equal(current, before) {
		return nil, fmt.Errorf("composition changed during move")
	}
	if err = replace(root, target.SourceFile, append(next, '\n')); err != nil {
		return nil, err
	}
	return order, nil
}
