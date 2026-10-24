package entityversion

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"path"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

var facadePattern = regexp.MustCompile(`(?s)const versions\s*=\s*\(\)\s*=>\s*\(\{(.*?)\}\);`)
var versionKey = regexp.MustCompile(`\b(v[1-9][0-9]*)\s*:`)
var versionFolder = regexp.MustCompile(`^v[1-9][0-9]*$`)
var importEntry = regexp.MustCompile(`from\s+["']\./(v[1-9][0-9]*)/([^"']+)["']`)

// Migrate сначала готовит все изменения; существующие ID, productId и исходники сохраняются.
func Migrate(frontend string) error {
	mu.Lock()
	defer mu.Unlock()
	config, err := projectconfig.Load(frontend)
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return err
	}
	defer root.Close()
	var defaults map[string]string
	data, err := root.ReadFile(config.Paths.LegacyVersions)
	if err != nil {
		return err
	}
	if err = json.Unmarshal(data, &defaults); err != nil {
		return err
	}
	changes := map[string][]byte{}
	for _, kind := range []projectconfig.EntityKind{projectconfig.ComponentKind, projectconfig.PageKind} {
		folder, _ := config.EntityRoot(kind)
		if err = guard(root, folder); os.IsNotExist(err) {
			continue
		} else if err != nil {
			return err
		}
		entries, err := fs.ReadDir(root.FS(), folder)
		if err != nil {
			return err
		}
		for _, entry := range entries {
			if !entry.IsDir() {
				continue
			}
			entity := path.Join(folder, entry.Name())
			if _, err = root.Lstat(path.Join(entity, config.EntityFiles.Identity)); os.IsNotExist(err) {
				continue
			}
			if err = planEntity(root, config, kind, entity, defaults, changes); err != nil {
				return err
			}
		}
		template := config.Paths.ComponentTemplate
		if kind == projectconfig.PageKind {
			template = config.Paths.PageTemplate
		}
		if _, err = root.Lstat(template); err == nil {
			if err = planEntity(root, config, kind, template, defaults, changes); err != nil {
				return err
			}
		}
	}
	before := map[string][]byte{}
	var written []string
	for name, data := range changes {
		old, err := root.ReadFile(name)
		if err != nil && !os.IsNotExist(err) {
			return err
		}
		before[name] = old
		if err = atomic(root, name, data); err != nil {
			for _, name := range written {
				if before[name] == nil {
					_ = root.Remove(name)
				} else {
					_ = atomic(root, name, before[name])
				}
			}
			return err
		}
		written = append(written, name)
	}
	return New(frontend).refreshProjection()
}
func planEntity(root *os.Root, config projectconfig.Config, kind projectconfig.EntityKind, folder string, defaults map[string]string, changes map[string][]byte) error {
	identityPath := path.Join(folder, config.EntityFiles.Identity)
	if err := guard(root, identityPath); err != nil {
		return err
	}
	data, err := root.ReadFile(identityPath)
	if err != nil {
		return err
	}
	var raw map[string]json.RawMessage
	var p Passport
	if json.Unmarshal(data, &raw) != nil || json.Unmarshal(data, &p) != nil {
		return fmt.Errorf("invalid identity: %s", folder)
	}
	indexPath := path.Join(folder, "index.ts")
	if err = guard(root, indexPath); err != nil {
		return err
	}
	index, err := root.ReadFile(indexPath)
	if err != nil {
		return err
	}
	facade := facadePattern.FindSubmatch(index)
	if len(facade) < 2 {
		return fmt.Errorf("unsupported version facade: %s", folder)
	}
	if p.Kind == "" {
		p.Kind = kind
		p.SchemaVersion = 1
		p.RecommendedVersion = defaults[p.ID]
		for _, match := range versionKey.FindAllStringSubmatch(string(facade[1]), -1) {
			p.Versions = append(p.Versions, match[1])
		}
		if p.RecommendedVersion == "" && len(p.Versions) > 0 {
			p.RecommendedVersion = p.Versions[0]
		}
	}
	entries := map[string]string{}
	for _, match := range importEntry.FindAllStringSubmatch(string(index), -1) {
		candidate := match[2]
		if path.Ext(candidate) == ".tsx" {
			candidate = strings.TrimSuffix(candidate, ".tsx")
		}
		if _, err := root.Lstat(path.Join(folder, match[1], candidate+".tsx")); err == nil {
			entries[match[1]] = candidate + ".tsx"
		}
	}
	directories, err := fs.ReadDir(root.FS(), folder)
	if err != nil {
		return err
	}
	maximum := 0
	for _, directory := range directories {
		if !versionFolder.MatchString(directory.Name()) {
			continue
		}
		if !directory.IsDir() {
			return fmt.Errorf("invalid version folder")
		}
		version := directory.Name()
		number, err := strconv.Atoi(version[1:])
		if err != nil || number == int(^uint(0)>>1) {
			return fmt.Errorf("version number exhausted")
		}
		if number > maximum {
			maximum = number
		}
		versionRoot := path.Join(folder, version)
		if err = guard(root, versionRoot); err != nil {
			return err
		}
		manifest := projectconfig.Version{SchemaVersion: 1, Version: version, Entry: entries[version]}
		name := path.Join(versionRoot, config.EntityFiles.VersionManifest)
		if old, err := root.ReadFile(name); err == nil {
			if json.Unmarshal(old, &manifest) != nil {
				return fmt.Errorf("invalid version manifest: %s", name)
			}
			manifest.Version = version
		}
		if manifest.Entry == "" {
			for _, candidate := range []string{"Component.tsx", "Page.tsx", p.ID + ".tsx"} {
				if _, err := root.Lstat(path.Join(versionRoot, candidate)); err == nil {
					manifest.Entry = candidate
					break
				}
			}
		}
		if manifest.Entry == "" {
			return fmt.Errorf("cannot determine entry: %s", versionRoot)
		}
		if _, err := root.Lstat(path.Join(versionRoot, config.EntityFiles.Composition)); err == nil {
			manifest.Composition = config.EntityFiles.Composition
		}
		encoded, _ := json.MarshalIndent(manifest, "", "  ")
		changes[name] = append(encoded, '\n')
	}
	if p.NextVersionNumber <= maximum {
		p.NextVersionNumber = maximum + 1
	}
	if err = p.Validate(); err != nil {
		return fmt.Errorf("%s: %w", folder, err)
	}
	sort.Slice(p.Versions, func(i, j int) bool {
		a, _ := strconv.Atoi(p.Versions[i][1:])
		b, _ := strconv.Atoi(p.Versions[j][1:])
		return a < b
	})
	encoded, _ := json.Marshal(p)
	var fields map[string]json.RawMessage
	_ = json.Unmarshal(encoded, &fields)
	for key, value := range fields {
		raw[key] = value
	}
	encoded, _ = json.MarshalIndent(raw, "", "  ")
	changes[identityPath] = append(encoded, '\n')
	return nil
}
