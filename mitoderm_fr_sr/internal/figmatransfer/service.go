// Package figmatransfer provides the independent Figma Make component transfer service.
package figmatransfer

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

// Service owns transfer state independently of the public manager process.
type Service struct {
	dataDir     string
	frontendDir string
	upload      sync.Mutex
	preview     sync.Mutex
	projects    sync.Mutex
	capture     sync.Mutex
	renderer    previewRenderer
	capturer    captureRenderer
}

// NewService validates separate frontend and private data directories.
func NewService(dataDir, frontendDir string) (*Service, error) {
	data, err := canonicalPath(dataDir)
	if err != nil {
		return nil, fmt.Errorf("invalid Figma transfer data directory: %w", err)
	}
	frontend, err := canonicalPath(frontendDir)
	if err != nil {
		return nil, fmt.Errorf("invalid frontend directory: %w", err)
	}
	info, err := os.Stat(frontend)
	if err != nil || !info.IsDir() {
		return nil, fmt.Errorf("frontend directory is unavailable")
	}
	relative, err := filepath.Rel(frontend, data)
	if err != nil || relative == "." || (relative != ".." && !strings.HasPrefix(relative, ".."+string(filepath.Separator))) {
		return nil, fmt.Errorf("Figma transfer data must be outside the frontend")
	}
	if err := os.MkdirAll(data, 0o700); err != nil {
		return nil, fmt.Errorf("create Figma transfer data directory: %w", err)
	}
	if err := os.MkdirAll(filepath.Join(data, "imports"), 0o700); err != nil {
		return nil, err
	}
	if err := os.MkdirAll(filepath.Join(data, "snapshots"), 0o700); err != nil {
		return nil, err
	}
	return &Service{dataDir: data, frontendDir: frontend, renderer: nodePreviewRenderer{}, capturer: nodeCaptureRenderer{}}, nil
}

// Health checks that the private data directory remains available.
func (s *Service) Health() error {
	info, err := os.Stat(s.dataDir)
	if err != nil || !info.IsDir() {
		return fmt.Errorf("Figma transfer data directory is unavailable")
	}
	return nil
}

func canonicalPath(name string) (string, error) {
	if name == "" || !filepath.IsAbs(name) {
		return "", fmt.Errorf("absolute path is required")
	}
	current := filepath.Clean(name)
	var suffix []string
	for {
		resolved, err := filepath.EvalSymlinks(current)
		if err == nil {
			for index := len(suffix) - 1; index >= 0; index-- {
				resolved = filepath.Join(resolved, suffix[index])
			}
			return resolved, nil
		}
		if !os.IsNotExist(err) {
			return "", err
		}
		parent := filepath.Dir(current)
		if parent == current {
			return "", err
		}
		suffix = append(suffix, filepath.Base(current))
		current = parent
	}
}
