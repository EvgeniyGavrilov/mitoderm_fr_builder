package componentareas

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path"
	"regexp"

	"mitoderm.local/service/internal/projectconfig"
)

// LayerResponse includes an owner-scoped CAS revision even when no link-areas.json exists.
type LayerResponse struct {
	ComponentID string        `json:"componentId"`
	Version     string        `json:"version"`
	Revision    string        `json:"revision"`
	Exists      bool          `json:"exists"`
	Document    LayerDocument `json:"document"`
}

type layerRequest struct {
	ComponentID      string          `json:"componentId"`
	Version          string          `json:"version"`
	ExpectedRevision string          `json:"expectedRevision"`
	Expected         json.RawMessage `json:"expected,omitempty"`
	Document         json.RawMessage `json:"document"`
}

type layerError struct {
	Code            string `json:"code"`
	Message         string `json:"message"`
	CurrentRevision string `json:"currentRevision,omitempty"`
}

func writeLayerJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func layerProblem(w http.ResponseWriter, status int, code, message string) {
	writeLayerJSON(w, status, struct {
		Error layerError `json:"error"`
	}{layerError{Code: code, Message: message}})
}

// Layer serves GET/PATCH /api/components/link-areas behind the manager's local editor gate.
// PATCH writes only the link-layer contract; component media is never read or stored.
func (h *Handler) Layer(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if r.Method != http.MethodGet && r.Method != http.MethodPatch {
		w.Header().Set("Allow", "GET, PATCH")
		layerProblem(w, 405, "method_not_allowed", "Use GET or PATCH")
		return
	}
	var req layerRequest
	if r.Method == http.MethodGet {
		req.ComponentID, req.Version = r.URL.Query().Get("componentId"), r.URL.Query().Get("version")
	} else {
		decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2*maxDocument+8192))
		decoder.DisallowUnknownFields()
		err := decoder.Decode(&req)
		if err == nil {
			err = decoder.Decode(&struct{}{})
			if err == io.EOF {
				err = nil
			} else if err == nil {
				err = errors.New("trailing JSON")
			}
		}
		if err != nil {
			var tooLarge *http.MaxBytesError
			if errors.As(err, &tooLarge) {
				layerProblem(w, 413, "document_too_large", "Request exceeds the two-document size limit")
			} else {
				layerProblem(w, 400, "invalid_request", "Expected one JSON object with componentId, version, expectedRevision, document")
			}
			return
		}
		if len(req.Document) > maxDocument {
			layerProblem(w, 413, "document_too_large", "Document exceeds 2 MB")
			return
		}
		if len(req.Expected) > 0 {
			if len(req.Expected) > maxDocument {
				layerProblem(w, 413, "document_too_large", "Expected document exceeds 2 MB")
				return
			}
			if req.ExpectedRevision != "" {
				layerProblem(w, 400, "invalid_request", "Send expected or expectedRevision, not both")
				return
			}
			if _, err := parseLayer(req.Expected); err != nil {
				layerProblem(w, 400, "invalid_expected", "Expected must be the previously imported layer document")
				return
			}
		} else if !regexp.MustCompile(`^[a-f0-9]{64}$`).MatchString(req.ExpectedRevision) {
			layerProblem(w, 400, "invalid_revision", "Read the layer and send its revision as expectedRevision")
			return
		}
		if _, err := parseLayer(req.Document); err != nil {
			layerProblem(w, 422, "invalid_document", err.Error())
			return
		}
	}
	if !component.MatchString(req.ComponentID) || !version.MatchString(req.Version) {
		layerProblem(w, 400, "invalid_owner", "Invalid componentId or version")
		return
	}
	unlock := LockDocuments()
	defer unlock()
	cfg, err := projectconfig.Load(h.frontend)
	if err != nil {
		layerProblem(w, 500, "storage_unavailable", "Invalid project configuration")
		return
	}
	loc, err := cfg.LocateVersion(projectconfig.ComponentKind, req.ComponentID, req.Version)
	if err != nil {
		layerProblem(w, 400, "invalid_owner", "Invalid component version")
		return
	}
	root, err := os.OpenRoot(h.frontend)
	if err != nil {
		layerProblem(w, 500, "storage_unavailable", "Workspace unavailable")
		return
	}
	defer root.Close()
	name := path.Join(loc.VersionRoot, "link-areas.json")
	manifest := path.Join(loc.VersionRoot, cfg.EntityFiles.VersionManifest)
	for _, check := range []struct {
		name     string
		optional bool
	}{{loc.IdentityPath, false}, {manifest, false}, {name, true}} {
		if err := checkPath(root, check.name, check.optional); err != nil {
			if os.IsNotExist(err) {
				layerProblem(w, 404, "owner_not_found", "Component or version not found")
			} else {
				layerProblem(w, 400, "invalid_owner", "Component paths must contain only regular files and directories")
			}
			return
		}
	}
	identity, err := readBounded(root, loc.IdentityPath, 65536)
	var owner struct {
		ID   string `json:"id"`
		Kind string `json:"kind"`
	}
	if err != nil || json.Unmarshal(identity, &owner) != nil || owner.ID != req.ComponentID || (owner.Kind != "" && owner.Kind != "component") {
		layerProblem(w, 400, "invalid_owner", "Identity does not match the requested component")
		return
	}
	metadata, err := readBounded(root, manifest, 65536)
	var meta struct {
		SchemaVersion int    `json:"schemaVersion"`
		Version       string `json:"version"`
	}
	if err != nil || json.Unmarshal(metadata, &meta) != nil || meta.SchemaVersion != 1 || meta.Version != req.Version {
		layerProblem(w, 400, "invalid_owner", "Version manifest does not match the requested version")
		return
	}
	stored, err := readBounded(root, name, maxDocument)
	exists := true
	if os.IsNotExist(err) {
		stored = []byte("null")
		exists = false
		err = nil
	} else if err != nil || !json.Valid(stored) {
		layerProblem(w, 500, "invalid_stored_document", "Stored layer is unreadable; it was not changed")
		return
	}
	doc := LayerDocument{SchemaVersion: 1, Enabled: false, Areas: []Area{}}
	if exists {
		doc, err = parseLayer(stored)
	}
	if err != nil {
		layerProblem(w, 500, "invalid_stored_document", "Stored layer is invalid; it was not changed")
		return
	}
	currentRevision := revision(req.ComponentID, req.Version, stored)
	if r.Method == http.MethodPatch {
		matches := currentRevision == req.ExpectedRevision
		if len(req.Expected) > 0 {
			// Compare the imported JSON snapshot without requiring a preliminary GET.
			// A missing file has the same logical value as the disabled empty layer.
			current, _ := json.Marshal(doc)
			matches = equivalent(current, req.Expected)
		}
		if !matches {
			writeLayerJSON(w, 409, struct {
				Error layerError `json:"error"`
			}{layerError{Code: "revision_conflict", Message: "Layer changed; reload before saving", CurrentRevision: currentRevision}})
			return
		}
		doc, err = parseLayer(req.Document)
		if err != nil {
			layerProblem(w, 422, "invalid_document", err.Error())
			return
		}
		output, err := json.MarshalIndent(doc, "", "  ")
		if err != nil {
			layerProblem(w, 500, "save_failed", "Could not encode layer")
			return
		}
		output = append(output, '\n')
		if len(output) > maxDocument {
			layerProblem(w, 413, "document_too_large", "Stored document exceeds 2 MB")
			return
		}
		if err := r.Context().Err(); err != nil {
			layerProblem(w, 408, "request_cancelled", "Save cancelled")
			return
		}
		if err := writeDocument(root, loc.VersionRoot, "link-areas.json", output); err != nil {
			layerProblem(w, 500, "save_failed", "Could not save layer")
			return
		}
		stored, exists = output, true
	}
	writeLayerJSON(w, 200, LayerResponse{ComponentID: req.ComponentID, Version: req.Version, Revision: revision(req.ComponentID, req.Version, stored), Exists: exists, Document: doc})
}
