package contextworkspace

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"unicode/utf8"

	"mitoderm.local/service/internal/projectconfig"
)

const (
	frontendDirectory = "mitoderm_fr"
	serviceDirectory  = "mitoderm_fr_sr"
)

var (
	entityPattern  = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_-]{0,127}$`)
	versionPattern = regexp.MustCompile(`^v[1-9][0-9]*$`)
)

var excludedDirectories = map[string]bool{
	".git": true, ".git-backups": true, "node_modules": true, "dist": true, "build": true,
	"agent-data": true, ".agent-context": true, ".tools": true, "bin": true, ".cache": true, "__pycache__": true,
}

// Catalog resolves the repository structure on every request so new Markdown files do not require a restart.
type Catalog struct {
	root string
}

// NewCatalog fixes the application root before any HTTP request is accepted.
func NewCatalog(root string) (*Catalog, error) {
	absolute, err := filepath.Abs(root)
	if err != nil {
		return nil, err
	}
	absolute, err = filepath.EvalSymlinks(absolute)
	if err != nil {
		return nil, err
	}
	for _, name := range []string{frontendDirectory, serviceDirectory} {
		info, err := os.Lstat(filepath.Join(absolute, name))
		if err != nil {
			return nil, err
		}
		if !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
			return nil, fmt.Errorf("application roots must be real directories")
		}
	}
	return &Catalog{root: absolute}, nil
}

type catalogIndex struct {
	config   projectconfig.Config
	nodes    map[string]*Node
	warnings []Warning
}

func newCatalogIndex(config projectconfig.Config) *catalogIndex {
	index := &catalogIndex{config: config, nodes: map[string]*Node{}, warnings: []Warning{}}
	index.ensureDirectory(".")
	return index
}

func classifyDirectory(name string) string {
	switch name {
	case ".":
		return "application"
	case frontendDirectory:
		return "frontend"
	case serviceDirectory:
		return "go-service"
	default:
		return "directory"
	}
}

func (index *catalogIndex) ensureDirectory(name string) *Node {
	if node, exists := index.nodes[name]; exists {
		return node
	}
	parent := ""
	if name != "." {
		parentNode := index.ensureDirectory(path.Dir(name))
		parent = parentNode.ID
	}
	title := path.Base(name)
	if name == "." {
		title = "Mitoderm"
	}
	node := &Node{ID: nodeID(name), Kind: classifyDirectory(name), Title: title, Path: name, ParentID: parent, ChildIDs: []string{}}
	index.nodes[name] = node
	return node
}

func markdownRole(name string) string {
	switch name {
	case "GUIDELINE.md":
		return "guideline"
	case "GUIDELINES.md":
		return "shared-guideline"
	case "README.md":
		return "readme"
	case "AGENTS.md":
		return "agents"
	default:
		if strings.HasSuffix(name, ".context.md") {
			return "context"
		}
		return ""
	}
}

func (index *catalogIndex) addDocument(name string) {
	index.ensureDirectory(path.Dir(name))
	role := markdownRole(path.Base(name))
	index.nodes[name] = &Node{
		ID: nodeID(name), Kind: "document", Title: path.Base(name), Path: name,
		ParentID: nodeID(path.Dir(name)), ChildIDs: []string{}, DocumentID: documentID(name), Role: role,
	}
}

func (index *catalogIndex) setKind(name, kind string) {
	node := index.ensureDirectory(name)
	node.Kind = kind
	if kind == "component" || kind == "page" {
		node.Title = path.Base(name)
	}
}

func (index *catalogIndex) warn(code, message, nodeID string) {
	index.warnings = append(index.warnings, Warning{Code: code, Message: message, NodeID: nodeID})
}

func (index *catalogIndex) scanEntities(root *os.Root, kind projectconfig.EntityKind) {
	entityRoot, err := index.config.EntityRoot(kind)
	if err != nil {
		return
	}
	folder := path.Join(frontendDirectory, entityRoot)
	entries, err := fs.ReadDir(root.FS(), folder)
	if errors.Is(err, os.ErrNotExist) {
		return
	}
	if err != nil {
		index.warn("entity_root_unavailable", "Не удалось прочитать корень сущностей", "")
		return
	}
	kindName := string(kind)
	for _, entry := range entries {
		if !entry.IsDir() || entry.Type()&os.ModeSymlink != 0 || !entityPattern.MatchString(entry.Name()) {
			continue
		}
		entityPath := path.Join(folder, entry.Name())
		identityPath := path.Join(entityPath, index.config.EntityFiles.Identity)
		data, err := internalRead(root, identityPath, 65536)
		if err != nil {
			continue
		}
		var identity struct {
			ID   string `json:"id"`
			Kind string `json:"kind"`
		}
		if json.Unmarshal(data, &identity) != nil || identity.ID != entry.Name() || (identity.Kind != "" && identity.Kind != kindName) {
			continue
		}
		index.setKind(entityPath, kindName)
		versions, err := fs.ReadDir(root.FS(), entityPath)
		if err != nil {
			continue
		}
		for _, version := range versions {
			if !version.IsDir() || version.Type()&os.ModeSymlink != 0 || !versionPattern.MatchString(version.Name()) {
				continue
			}
			index.setKind(path.Join(entityPath, version.Name()), kindName+"-version")
		}
	}
}

func (index *catalogIndex) addRelation(source *Node, kind, targetPath, role string) {
	target, exists := index.nodes[targetPath]
	if !exists {
		return
	}
	for _, relation := range source.Relations {
		if relation.Type == kind && relation.TargetID == target.ID && relation.Role == role {
			return
		}
	}
	source.Relations = append(source.Relations, Relation{Type: kind, TargetID: target.ID, Role: role})
}

func (index *catalogIndex) addContextRelations(root *os.Root) {
	componentsRoot := path.Join(frontendDirectory, index.config.Paths.ComponentsRoot)
	for _, node := range index.nodes {
		if node.Kind != "component-version" && node.Kind != "page-version" {
			continue
		}
		entityPath := path.Dir(node.Path)
		index.addRelation(node, "local-guideline", path.Join(entityPath, "GUIDELINE.md"), "")
		if node.Kind == "component-version" {
			index.addRelation(node, "shared-guideline", path.Join(componentsRoot, index.config.EntityFiles.Guidelines), "")
		} else {
			index.addRelation(node, "shared-guideline", path.Join(frontendDirectory, index.config.Paths.PagesRoot, index.config.EntityFiles.Guidelines), "")
		}
		if node.Kind != "component-version" {
			continue
		}
		contextPath := path.Join(node.Path, index.config.EntityFiles.AgentContext)
		data, err := internalRead(root, contextPath, 65536)
		if errors.Is(err, os.ErrNotExist) || errors.Is(err, ErrNotFound) {
			continue
		}
		if err != nil {
			index.warn("related_components_unavailable", "Не удалось прочитать связанные компоненты", node.ID)
			continue
		}
		var context struct {
			Related []struct {
				ComponentID string `json:"componentId"`
				Version     string `json:"version"`
				Role        string `json:"role"`
			} `json:"relatedComponents"`
		}
		if json.Unmarshal(data, &context) != nil {
			index.warn("invalid_related_components", "Некорректный agent-context.json", node.ID)
			continue
		}
		for _, related := range context.Related {
			if !entityPattern.MatchString(related.ComponentID) || !versionPattern.MatchString(related.Version) || len(related.Role) > 128 || !utf8.ValidString(related.Role) {
				index.warn("invalid_related_components", "Некорректная ссылка на связанный компонент", node.ID)
				continue
			}
			target := path.Join(componentsRoot, related.ComponentID, related.Version)
			if _, exists := index.nodes[target]; !exists {
				index.warn("related_component_not_found", "Связанный компонент или версия не найдены", node.ID)
				continue
			}
			index.addRelation(node, "related-component", target, related.Role)
		}
	}
}

func (index *catalogIndex) finish() {
	for _, node := range index.nodes {
		node.ChildIDs = []string{}
	}
	for name, node := range index.nodes {
		if name == "." {
			continue
		}
		if parent, exists := index.nodes[path.Dir(name)]; exists {
			parent.ChildIDs = append(parent.ChildIDs, node.ID)
		}
	}
	byID := map[string]*Node{}
	for _, node := range index.nodes {
		byID[node.ID] = node
	}
	for _, node := range index.nodes {
		sort.Slice(node.ChildIDs, func(i, j int) bool {
			left, right := byID[node.ChildIDs[i]], byID[node.ChildIDs[j]]
			if (left.Kind == "document") != (right.Kind == "document") {
				return left.Kind == "document"
			}
			return left.Path < right.Path
		})
	}
}

func (index *catalogIndex) sortedNodes() []Node {
	paths := make([]string, 0, len(index.nodes))
	for name := range index.nodes {
		paths = append(paths, name)
	}
	sort.Strings(paths)
	nodes := make([]Node, 0, len(paths))
	for _, name := range paths {
		nodes = append(nodes, *index.nodes[name])
	}
	return nodes
}

func (c *Catalog) load() (*catalogIndex, error) {
	config, err := projectconfig.Load(filepath.Join(c.root, frontendDirectory))
	if err != nil {
		return nil, err
	}
	root, err := os.OpenRoot(c.root)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	index := newCatalogIndex(config)
	if _, err = root.Lstat("README.md"); err == nil {
		index.addDocument("README.md")
	}
	for _, folder := range []string{frontendDirectory, serviceDirectory} {
		info, statErr := root.Lstat(folder)
		if statErr != nil || !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
			return nil, fmt.Errorf("invalid application root: %s", folder)
		}
		err = fs.WalkDir(root.FS(), folder, func(name string, entry fs.DirEntry, walkErr error) error {
			if walkErr != nil {
				return walkErr
			}
			if entry.Type()&os.ModeSymlink != 0 {
				if entry.IsDir() {
					return fs.SkipDir
				}
				return nil
			}
			if entry.IsDir() {
				if name != folder && excludedDirectories[entry.Name()] {
					return fs.SkipDir
				}
				return nil
			}
			if entry.Type().IsRegular() && markdownRole(entry.Name()) != "" {
				index.addDocument(name)
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
	}
	index.scanEntities(root, projectconfig.ComponentKind)
	index.scanEntities(root, projectconfig.PageKind)
	index.addContextRelations(root)
	index.finish()
	return index, nil
}

// Tree returns physical nodes and adds owner only after validating the selected placement.
func (c *Catalog) Tree(selection Selection) (TreeResponse, error) {
	index, err := c.load()
	if err != nil {
		return TreeResponse{}, err
	}
	selected := ""
	if selection.Kind != "" || selection.ID != "" || selection.Version != "" || selection.SourceFile != "" || selection.BlockKey != "" {
		root, rootErr := os.OpenRoot(c.root)
		if rootErr != nil {
			return TreeResponse{}, rootErr
		}
		defer root.Close()
		selected, err = index.resolveSelection(root, selection)
		if err != nil {
			return TreeResponse{}, err
		}
	}
	return TreeResponse{SchemaVersion: SchemaVersion, RootID: nodeID("."), SelectedNodeID: selected, Nodes: index.sortedNodes(), Warnings: index.warnings}, nil
}

// Children returns only direct physical children of an indexed node.
func (c *Catalog) Children(id string) (ChildrenResponse, error) {
	name, err := decodeID("n_", id, false)
	if err != nil {
		return ChildrenResponse{}, err
	}
	index, err := c.load()
	if err != nil {
		return ChildrenResponse{}, err
	}
	node, exists := index.nodes[name]
	if !exists {
		return ChildrenResponse{}, ErrNotFound
	}
	byID := map[string]Node{}
	for _, candidate := range index.nodes {
		byID[candidate.ID] = *candidate
	}
	children := make([]Node, 0, len(node.ChildIDs))
	for _, childID := range node.ChildIDs {
		children = append(children, byID[childID])
	}
	return ChildrenResponse{SchemaVersion: SchemaVersion, ParentID: id, Nodes: children, Warnings: index.warnings}, nil
}

func (index *catalogIndex) resolveSelection(root *os.Root, selection Selection) (string, error) {
	if (selection.Kind != "component" && selection.Kind != "page") || !entityPattern.MatchString(selection.ID) || !versionPattern.MatchString(selection.Version) {
		return "", ErrInvalid
	}
	rootName := index.config.Paths.ComponentsRoot
	if selection.Kind == "page" {
		rootName = index.config.Paths.PagesRoot
	}
	selectedPath := path.Join(frontendDirectory, rootName, selection.ID, selection.Version)
	selected, exists := index.nodes[selectedPath]
	if !exists || selected.Kind != selection.Kind+"-version" {
		return "", ErrNotFound
	}
	if selection.SourceFile == "" && selection.BlockKey == "" {
		return selected.ID, nil
	}
	if selection.Kind != "component" || selection.SourceFile == "" || selection.BlockKey == "" {
		return "", ErrInvalid
	}
	if err := index.resolveOwner(root, selected, selection); err != nil {
		return "", err
	}
	return selected.ID, nil
}

func (index *catalogIndex) resolveOwner(root *os.Root, selected *Node, selection Selection) error {
	source := selection.SourceFile
	if !canonicalPath(source) {
		return ErrInvalid
	}
	ownerPath := ""
	for _, entityRoot := range []string{index.config.Paths.ComponentsRoot, index.config.Paths.PagesRoot} {
		prefix := entityRoot + "/"
		if !strings.HasPrefix(source, prefix) {
			continue
		}
		remainder := strings.TrimPrefix(source, prefix)
		parts := strings.Split(remainder, "/")
		if len(parts) < 3 || parts[len(parts)-1] != index.config.EntityFiles.Composition || !entityPattern.MatchString(parts[0]) || !versionPattern.MatchString(parts[1]) {
			continue
		}
		ownerPath = path.Join(frontendDirectory, entityRoot, parts[0], parts[1])
		break
	}
	if ownerPath == "" {
		return ErrInvalid
	}
	data, err := internalRead(root, path.Join(frontendDirectory, source), MaxDocumentBytes)
	if err != nil {
		index.warn("owner_unavailable", "Не удалось прочитать список владельца", selected.ID)
		return nil
	}
	var blocks []struct {
		Key         string `json:"key"`
		ComponentID string `json:"componentId"`
	}
	if json.Unmarshal(data, &blocks) != nil {
		index.warn("owner_unavailable", "Некорректный список владельца", selected.ID)
		return nil
	}
	matches := 0
	componentID := ""
	for _, block := range blocks {
		if block.Key == selection.BlockKey {
			matches++
			componentID = block.ComponentID
		}
	}
	if matches == 0 {
		index.warn("owner_not_found", "Блок владельца не найден", selected.ID)
		return nil
	}
	if matches > 1 {
		index.warn("owner_ambiguous", "Ключ владельца не уникален", selected.ID)
		return nil
	}
	if componentID != selection.ID {
		index.warn("owner_mismatch", "Владелец указывает на другой компонент", selected.ID)
		return nil
	}
	if _, exists := index.nodes[ownerPath]; !exists {
		index.warn("owner_not_found", "Версия владельца не найдена", selected.ID)
		return nil
	}
	index.addRelation(selected, "owner", ownerPath, "")
	return nil
}
