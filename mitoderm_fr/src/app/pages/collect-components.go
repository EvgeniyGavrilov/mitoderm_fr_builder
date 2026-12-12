// Run from the repository root:
// go run mitoderm_fr/src/app/pages/collect-components.go
// Reads saved JSON and component imports, writes components-required.json, then runs every required prepare.go.
package main

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strings"
)

type project struct {
	SchemaVersion int
	Paths         struct{ PagesRoot, ComponentsRoot, Routes, ClientRoot string }
	EntityFiles   struct{ Identity, VersionManifest string }
}
type route struct {
	PageID, Version string
	Children        []route
}
type identity struct {
	ID, Kind, RecommendedVersion string
	Versions                     []string
}
type block struct {
	ComponentID, Version string
	Hidden               bool
}

// Both directories are relative to the current frontend root.
// CopyPaths are relative to these directories; directories are copied recursively.
type componentRequirement struct {
	Versions      []string `json:"versions"`
	PrepareScript string   `json:"prepareScript,omitempty"`
	SourceDir     string   `json:"sourceDir"`
	TargetDir     string   `json:"targetDir"`
	CopyPaths     []string `json:"copyPaths"`
}

var validID = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_-]*$`)
var validVersion = regexp.MustCompile(`^v[1-9][0-9]*$`)

func readJSON(root *os.Root, name string, target any) error {
	data, err := root.ReadFile(name)
	if err != nil {
		return err
	}
	if err = json.Unmarshal(data, target); err != nil {
		return fmt.Errorf("%s: %w", name, err)
	}
	return nil
}

// Resolve only saved assignments; an explicit missing version is an error.
func resolve(root *os.Root, directory, identityFile, id, version, kind string) (string, error) {
	if !validID.MatchString(id) {
		return "", fmt.Errorf("invalid %s ID %q", kind, id)
	}
	name := path.Join(directory, id, identityFile)
	var record identity
	if err := readJSON(root, name, &record); err != nil {
		return "", err
	}
	if record.ID != id || record.Kind != kind {
		return "", fmt.Errorf("%s: identity mismatch", name)
	}
	if version == "" {
		version = record.RecommendedVersion
	}
	if !validVersion.MatchString(version) || !slices.Contains(record.Versions, version) {
		return "", fmt.Errorf("%s: version %q is not published", name, version)
	}
	return version, nil
}

var componentImport = regexp.MustCompile(`["']@components/([A-Za-z_][A-Za-z0-9_-]*)(?:/([^"']*))?["']`)
var parentVersionImport = regexp.MustCompile(`["']\.\./(v[1-9][0-9]*)/[^"']*["']`)

type componentReference struct {
	ID, Version string
}

func componentImports(root *os.Root, directory, skipDirectory string) ([]componentReference, error) {
	references := map[string]componentReference{}
	err := fs.WalkDir(root.FS(), directory, func(name string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if name == skipDirectory && entry.IsDir() {
			return fs.SkipDir
		}
		if entry.Type()&os.ModeSymlink != 0 {
			return fmt.Errorf("symbolic link in import scan: %s", name)
		}
		if entry.IsDir() {
			return nil
		}
		extension := path.Ext(name)
		if extension != ".ts" && extension != ".tsx" && extension != ".js" && extension != ".jsx" {
			return nil
		}
		base := path.Base(name)
		if strings.Contains(base, ".test.") || strings.Contains(base, ".spec.") {
			return nil
		}
		data, err := root.ReadFile(name)
		if err != nil {
			return err
		}
		for _, match := range componentImport.FindAllStringSubmatch(string(data), -1) {
			if match[1] == "ui" {
				continue
			}
			version := ""
			candidate := strings.Split(match[2], "/")[0]
			if validVersion.MatchString(candidate) {
				version = candidate
			}
			reference := componentReference{ID: match[1], Version: version}
			references[reference.ID+"\x00"+reference.Version] = reference
		}
		for _, match := range parentVersionImport.FindAllStringSubmatch(string(data), -1) {
			reference := componentReference{Version: match[1]}
			references[reference.ID+"\x00"+reference.Version] = reference
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	result := make([]componentReference, 0, len(references))
	for _, reference := range references {
		result = append(result, reference)
	}
	slices.SortFunc(result, func(a, b componentReference) int {
		if a.ID != b.ID {
			return strings.Compare(a.ID, b.ID)
		}
		return strings.Compare(a.Version, b.Version)
	})
	return result, nil
}

func collect(frontend string) (map[string]componentRequirement, string, []string, error) {
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return nil, "", nil, err
	}
	defer root.Close()
	var config project
	if err = readJSON(root, "src/app/config/project.json", &config); err != nil {
		return nil, "", nil, err
	}
	if config.SchemaVersion != 1 {
		return nil, "", nil, fmt.Errorf("unsupported project schema")
	}
	for _, name := range []string{config.Paths.PagesRoot, config.Paths.ComponentsRoot, config.Paths.Routes, config.Paths.ClientRoot, config.EntityFiles.Identity, config.EntityFiles.VersionManifest} {
		if name == "." || !fs.ValidPath(name) || strings.Contains(name, `\`) {
			return nil, "", nil, fmt.Errorf("invalid configured path %q", name)
		}
	}
	var routes []route
	if err = readJSON(root, config.Paths.Routes, &routes); err != nil {
		return nil, "", nil, err
	}
	requirements := map[string][]string{}
	add := func(id, version string) error {
		selected, err := resolve(root, config.Paths.ComponentsRoot, config.EntityFiles.Identity, id, version, "component")
		if err != nil {
			return err
		}
		if !slices.Contains(requirements[id], selected) {
			requirements[id] = append(requirements[id], selected)
		}
		return nil
	}
	visited := map[string]bool{}
	skipped := []string{}
	var visit func([]route) error
	visit = func(nodes []route) error {
		for _, node := range nodes {
			if node.PageID != "" {
				version, err := resolve(root, config.Paths.PagesRoot, config.EntityFiles.Identity, node.PageID, node.Version, "page")
				if err != nil {
					return fmt.Errorf("%s: %w", config.Paths.Routes, err)
				}
				page := node.PageID + "/" + version
				if !visited[page] {
					visited[page] = true
					folder := path.Join(config.Paths.PagesRoot, page)
					var metadata struct{ Version, Composition string }
					file := path.Join(folder, config.EntityFiles.VersionManifest)
					if err = readJSON(root, file, &metadata); err != nil {
						return err
					}
					if metadata.Version != version {
						return fmt.Errorf("%s: version mismatch", file)
					}
					if metadata.Composition == "" {
						skipped = append(skipped, page)
					} else {
						if metadata.Composition == "." || !fs.ValidPath(metadata.Composition) || strings.Contains(metadata.Composition, `\`) {
							return fmt.Errorf("%s: invalid composition path", file)
						}
						file = path.Join(folder, metadata.Composition)
						var blocks []block
						if err = readJSON(root, file, &blocks); err != nil {
							return err
						}
						for _, item := range blocks {
							if item.Hidden {
								continue
							}
							if err := add(item.ComponentID, item.Version); err != nil {
								return fmt.Errorf("%s: %w", file, err)
							}
						}
					}
				}
			}
			if err := visit(node.Children); err != nil {
				return err
			}
		}
		return nil
	}
	if err = visit(routes); err != nil {
		return nil, "", nil, err
	}
	direct, err := componentImports(root, "src", config.Paths.ComponentsRoot)
	if err != nil {
		return nil, "", nil, err
	}
	for _, reference := range direct {
		if reference.Version == "" {
			if _, exists := requirements[reference.ID]; exists {
				continue
			}
		}
		if err := add(reference.ID, reference.Version); err != nil {
			return nil, "", nil, err
		}
	}
	scanned := map[string]bool{}
	for {
		ids := make([]string, 0, len(requirements))
		for id := range requirements {
			ids = append(ids, id)
		}
		slices.Sort(ids)
		changed := false
		for _, id := range ids {
			for _, version := range slices.Clone(requirements[id]) {
				key := id + "/" + version
				if scanned[key] {
					continue
				}
				scanned[key] = true
				dependencies, err := componentImports(root, path.Join(config.Paths.ComponentsRoot, id, version), "")
				if err != nil {
					return nil, "", nil, err
				}
				for _, dependency := range dependencies {
					if dependency.ID == "" {
						dependency.ID = id
					}
					if dependency.Version == "" {
						if _, exists := requirements[dependency.ID]; exists {
							continue
						}
					}
					before := len(requirements[dependency.ID])
					if err := add(dependency.ID, dependency.Version); err != nil {
						return nil, "", nil, err
					}
					if len(requirements[dependency.ID]) > before {
						changed = true
					}
				}
			}
		}
		if !changed {
			break
		}
	}
	for _, versions := range requirements {
		// Numeric order without conversion or integer limits: v2 precedes v10.
		slices.SortFunc(versions, func(a, b string) int {
			if len(a) != len(b) {
				return len(a) - len(b)
			}
			return strings.Compare(a, b)
		})
	}
	slices.Sort(skipped)
	result := map[string]componentRequirement{}
	for id, versions := range requirements {
		entry, err := describeCopy(root, path.Join(config.Paths.ComponentsRoot, id), versions, config.Paths.ClientRoot)
		if err != nil {
			return nil, "", nil, err
		}
		result[id] = entry
	}
	return result, path.Join(config.Paths.PagesRoot, "components-required.json"), skipped, nil
}

// Keep all shared files/directories and the selected version directories as-is.
// This only describes files to copy; prepare.go rewrites the prepared facade.
func describeCopy(root *os.Root, directory string, versions []string, clientRoot string) (componentRequirement, error) {
	entry := componentRequirement{Versions: versions, SourceDir: directory, TargetDir: path.Join(clientRoot, directory), CopyPaths: []string{}}
	for _, version := range versions {
		name := path.Join(directory, version)
		info, err := root.Lstat(name)
		if err != nil {
			return entry, err
		}
		if !info.IsDir() {
			return entry, fmt.Errorf("%s: expected a version directory", name)
		}
	}
	children, err := fs.ReadDir(root.FS(), directory)
	if err != nil {
		return entry, err
	}
	for _, child := range children {
		if validVersion.MatchString(child.Name()) && !slices.Contains(versions, child.Name()) {
			continue
		}
		if child.Type()&os.ModeSymlink != 0 {
			return entry, fmt.Errorf("%s: symbolic links are not supported in copy paths", path.Join(directory, child.Name()))
		}
		entry.CopyPaths = append(entry.CopyPaths, child.Name())
		if child.Name() == "prepare.go" && !child.IsDir() {
			entry.PrepareScript = path.Join(directory, child.Name())
		}
	}
	return entry, nil
}

type prepareExecutor func(frontend, script string) error

func executePrepare(frontend, script string) error {
	command := exec.Command("go", "run", script)
	command.Dir = frontend
	command.Stdout = os.Stdout
	command.Stderr = os.Stderr
	return command.Run()
}

func run(frontend string) error {
	return runWithExecutor(frontend, executePrepare)
}

func runWithExecutor(frontend string, execute prepareExecutor) error {
	requirements, name, skipped, err := collect(frontend)
	if err != nil {
		return err
	}
	ids := make([]string, 0, len(requirements))
	for id := range requirements {
		ids = append(ids, id)
	}
	slices.Sort(ids)
	for _, id := range ids {
		entry := requirements[id]
		expected := path.Join(entry.SourceDir, "prepare.go")
		if entry.PrepareScript == "" {
			return fmt.Errorf("%s: missing %s", id, expected)
		}
		if entry.PrepareScript != expected {
			return fmt.Errorf("%s: unexpected preparer %s", id, entry.PrepareScript)
		}
	}
	data, err := json.MarshalIndent(requirements, "", "  ")
	if err != nil {
		return err
	}
	output := filepath.Join(frontend, filepath.FromSlash(name))
	// Replace only after every input has been read successfully.
	temporary, err := os.CreateTemp(filepath.Dir(output), ".components-required-*")
	if err != nil {
		return err
	}
	defer os.Remove(temporary.Name())
	if _, err = temporary.Write(append(data, '\n')); err != nil {
		temporary.Close()
		return err
	}
	if err = temporary.Close(); err != nil {
		return err
	}
	if err = os.Rename(temporary.Name(), output); err != nil {
		return err
	}
	fmt.Printf("%s: %d components\n", output, len(requirements))
	for _, page := range skipped {
		fmt.Fprintf(os.Stderr, "Warning: %s has no JSON composition; its components are not included.\n", page)
	}
	for _, id := range ids {
		entry := requirements[id]
		if err := execute(frontend, entry.PrepareScript); err != nil {
			return fmt.Errorf("prepare %s with %s: %w", id, entry.PrepareScript, err)
		}
	}
	fmt.Printf("Prepared %d components\n", len(ids))
	return nil
}

func main() {
	// Locate the frontend from this script, independently of the caller's cwd.
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		fmt.Fprintln(os.Stderr, "cannot locate script")
		os.Exit(1)
	}
	frontend := filepath.Clean(filepath.Join(filepath.Dir(file), "../../.."))
	if err := run(frontend); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
