// Package contextworkspace provides a read-only Markdown view of the application context.
package contextworkspace

import (
	"encoding/base64"
	"errors"
	"path"
	"strings"
)

const (
	// SchemaVersion is the public HTTP contract version.
	SchemaVersion = 1
	// MaxDocumentBytes limits both Markdown responses and internal metadata reads that use it explicitly.
	MaxDocumentBytes int64 = 1 << 20
)

var (
	ErrInvalid     = errors.New("invalid context workspace request")
	ErrNotFound    = errors.New("context workspace node not found")
	ErrForbidden   = errors.New("context workspace path is forbidden")
	ErrTooLarge    = errors.New("context workspace document is too large")
	ErrInvalidText = errors.New("context workspace document must be UTF-8 Markdown")
)

// Selection identifies an entity version; owner fields resolve its current placement without guessing a page.
type Selection struct {
	Kind       string
	ID         string
	Version    string
	SourceFile string
	BlockKey   string
}

// Relation is a logical context edge, never a replacement for the physical parent directory.
type Relation struct {
	Type     string `json:"type"`
	TargetID string `json:"targetId"`
	Role     string `json:"role,omitempty"`
}

// Node is a real repository directory, entity version, or indexed Markdown document.
type Node struct {
	ID         string     `json:"id"`
	Kind       string     `json:"kind"`
	Title      string     `json:"title"`
	Path       string     `json:"path"`
	ParentID   string     `json:"parentId,omitempty"`
	ChildIDs   []string   `json:"childIds"`
	DocumentID string     `json:"documentId,omitempty"`
	Role       string     `json:"role,omitempty"`
	Relations  []Relation `json:"relations,omitempty"`
}

// Warning reports an unresolved optional relation without hiding the readable tree.
type Warning struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	NodeID  string `json:"nodeId,omitempty"`
}

// TreeResponse contains the current indexed physical tree and optional selected version.
type TreeResponse struct {
	SchemaVersion  int       `json:"schemaVersion"`
	RootID         string    `json:"rootId"`
	SelectedNodeID string    `json:"selectedNodeId,omitempty"`
	Nodes          []Node    `json:"nodes"`
	Warnings       []Warning `json:"warnings"`
}

// ChildrenResponse contains direct physical children of one indexed node.
type ChildrenResponse struct {
	SchemaVersion int       `json:"schemaVersion"`
	ParentID      string    `json:"parentId"`
	Nodes         []Node    `json:"nodes"`
	Warnings      []Warning `json:"warnings"`
}

// Capabilities is server-driven; this stage never grants document mutations.
type Capabilities struct {
	Edit          bool `json:"edit"`
	CreateSibling bool `json:"createSibling"`
}

// Document is a complete Markdown snapshot with an optimistic-concurrency revision.
type Document struct {
	ID           string       `json:"id"`
	NodeID       string       `json:"nodeId"`
	Name         string       `json:"name"`
	Path         string       `json:"path"`
	MediaType    string       `json:"mediaType"`
	Role         string       `json:"role,omitempty"`
	Content      string       `json:"content"`
	Revision     string       `json:"revision"`
	Size         int          `json:"size"`
	Capabilities Capabilities `json:"capabilities"`
}

// ErrorBody is the stable machine-readable HTTP error.
type ErrorBody struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

// ErrorResponse wraps errors consistently across tree and document endpoints.
type ErrorResponse struct {
	Error ErrorBody `json:"error"`
}

func encodeID(prefix, value string) string {
	return prefix + base64.RawURLEncoding.EncodeToString([]byte(value))
}

func decodeID(prefix, value string, markdown bool) (string, error) {
	if !strings.HasPrefix(value, prefix) {
		return "", ErrInvalid
	}
	decoded, err := base64.RawURLEncoding.DecodeString(strings.TrimPrefix(value, prefix))
	if err != nil {
		return "", ErrInvalid
	}
	name := string(decoded)
	if !canonicalPath(name) || (markdown && path.Ext(name) != ".md") {
		return "", ErrInvalid
	}
	return name, nil
}

func canonicalPath(value string) bool {
	if value == "." {
		return true
	}
	if value == "" || path.IsAbs(value) || path.Clean(value) != value || strings.ContainsAny(value, "\\:\x00") {
		return false
	}
	for _, part := range strings.Split(value, "/") {
		if part == "" || part == "." || part == ".." || strings.TrimSpace(part) != part {
			return false
		}
	}
	return true
}

func nodeID(name string) string     { return encodeID("n_", name) }
func documentID(name string) string { return encodeID("d_", name) }
