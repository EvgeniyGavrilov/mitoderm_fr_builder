package contextworkspace

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"strings"
	"unicode/utf8"
)

func checkRegularPath(root *os.Root, name string) (os.FileInfo, error) {
	if !canonicalPath(name) || name == "." {
		return nil, ErrInvalid
	}
	parts := strings.Split(name, "/")
	for index := range parts {
		info, err := root.Lstat(strings.Join(parts[:index+1], "/"))
		if err != nil {
			return nil, err
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return nil, ErrForbidden
		}
		if index < len(parts)-1 && !info.IsDir() {
			return nil, ErrNotFound
		}
		if index == len(parts)-1 && !info.Mode().IsRegular() {
			return nil, ErrNotFound
		}
	}
	return root.Lstat(name)
}

func readRegular(root *os.Root, name string, maximum int64) ([]byte, error) {
	info, err := checkRegularPath(root, name)
	if err != nil {
		return nil, err
	}
	if info.Size() > maximum {
		return nil, ErrTooLarge
	}
	file, err := root.Open(name)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, maximum+1))
	if err != nil {
		return nil, err
	}
	if int64(len(data)) > maximum {
		return nil, ErrTooLarge
	}
	return data, nil
}

// Document reads exactly the indexed file and never accepts a raw filesystem path.
func (c *Catalog) Document(id string) (Document, error) {
	name, err := decodeID("d_", id, true)
	if err != nil {
		return Document{}, err
	}
	index, err := c.load()
	if err != nil {
		return Document{}, err
	}
	node, exists := index.nodes[name]
	if !exists || node.DocumentID != id {
		return Document{}, ErrNotFound
	}
	root, err := os.OpenRoot(c.root)
	if err != nil {
		return Document{}, err
	}
	defer root.Close()
	data, err := readRegular(root, name, MaxDocumentBytes)
	if errors.Is(err, os.ErrNotExist) {
		return Document{}, ErrNotFound
	}
	if err != nil {
		return Document{}, err
	}
	if !utf8.Valid(data) || bytes.IndexByte(data, 0) >= 0 {
		return Document{}, ErrInvalidText
	}
	hash := sha256.Sum256(data)
	return Document{
		ID: id, NodeID: node.ID, Name: path.Base(name), Path: name,
		MediaType: "text/markdown; charset=utf-8", Role: node.Role,
		Content: string(data), Revision: "sha256:" + hex.EncodeToString(hash[:]), Size: len(data),
		Capabilities: Capabilities{Edit: false, CreateSibling: false},
	}, nil
}

func internalRead(root *os.Root, name string, maximum int64) ([]byte, error) {
	data, err := readRegular(root, name, maximum)
	if err != nil && !errors.Is(err, os.ErrNotExist) && !errors.Is(err, ErrNotFound) && !errors.Is(err, ErrForbidden) && !errors.Is(err, ErrTooLarge) {
		return nil, fmt.Errorf("read %s: %w", name, err)
	}
	return data, err
}
