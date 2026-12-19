// Generate the component development facade or prepare its selected-version test copy.
package main

import (
	"crypto/rand"
	"encoding/json"
	"flag"
	"fmt"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strings"
)

type copyPlan struct {
	Versions  []string `json:"versions"`
	SourceDir string   `json:"sourceDir"`
	TargetDir string   `json:"targetDir"`
	CopyPaths []string `json:"copyPaths"`
}

type componentPassport struct {
	ID, Kind, RecommendedVersion string
	Versions                     []string
}

const ownership = "component prepare.go\n"
const ownershipFile = ".component-prepared"

var versionName = regexp.MustCompile(`^v[1-9][0-9]*$`)

func sectionRange(lines []string, name string) (int, int, error) {
	start, end := -1, -1
	for i, line := range lines {
		switch strings.TrimSpace(line) {
		case "// @" + name + "_start":
			if start != -1 {
				return 0, 0, fmt.Errorf("duplicate %s start marker", name)
			}
			start = i
		case "// @" + name + "_end":
			if end != -1 {
				return 0, 0, fmt.Errorf("duplicate %s end marker", name)
			}
			end = i
		}
	}
	if start < 0 || end <= start {
		return 0, 0, fmt.Errorf("missing or reversed %s markers", name)
	}
	for _, line := range lines[start+1 : end] {
		if strings.HasPrefix(strings.TrimSpace(line), "// @") {
			return 0, 0, fmt.Errorf("nested markers inside %s", name)
		}
	}
	return start, end, nil
}

func fillSection(source, name string, body []string) (string, error) {
	lines := strings.Split(source, "\n")
	start, end, err := sectionRange(lines, name)
	if err != nil {
		return "", err
	}
	for _, line := range lines[start+1 : end] {
		if strings.TrimSpace(line) != "" {
			return "", fmt.Errorf("template section %s must be empty", name)
		}
	}
	next := append([]string{}, lines[:start+1]...)
	next = append(next, body...)
	next = append(next, lines[end:]...)
	return strings.Join(next, "\n"), nil
}

func normalizeVersions(versions []string) ([]string, error) {
	versions = slices.Clone(versions)
	if len(versions) == 0 {
		return nil, fmt.Errorf("no component versions selected")
	}
	for _, version := range versions {
		if !versionName.MatchString(version) {
			return nil, fmt.Errorf("invalid component version %q", version)
		}
	}
	slices.SortFunc(versions, func(a, b string) int {
		if len(a) != len(b) {
			return len(a) - len(b)
		}
		return strings.Compare(a, b)
	})
	return slices.Compact(versions), nil
}

func renderIndex(template string, versions []string) (string, error) {
	versions, err := normalizeVersions(versions)
	if err != nil {
		return "", err
	}
	result := template
	for _, section := range []string{"imports", "versions"} {
		body := []string{}
		for _, version := range versions {
			alias := "V" + strings.TrimPrefix(version, "v")
			if section == "imports" {
				body = append(body, `import * as `+alias+` from "./`+version+`/useVersion";`)
			} else {
				body = append(body, `  `+version+`: { Component: `+alias+`.Component, dictionary: `+alias+`.dictionary },`)
			}
		}
		result, err = fillSection(result, section, body)
		if err != nil {
			return "", err
		}
	}
	return strings.ReplaceAll(result, "{{firstVersion}}", versions[0]), nil
}

func readPassport(root *os.Root, sourceDir, identityFile string) (componentPassport, []byte, error) {
	if !fs.ValidPath(sourceDir) || sourceDir == "." || strings.Contains(sourceDir, `\`) || strings.HasPrefix(sourceDir, "build/") {
		return componentPassport{}, nil, fmt.Errorf("invalid component source directory")
	}
	if !fs.ValidPath(identityFile) || path.Base(identityFile) != identityFile {
		return componentPassport{}, nil, fmt.Errorf("invalid identity filename")
	}
	raw, err := root.ReadFile(path.Join(sourceDir, identityFile))
	if err != nil {
		return componentPassport{}, nil, err
	}
	var passport componentPassport
	if err = json.Unmarshal(raw, &passport); err != nil {
		return componentPassport{}, nil, err
	}
	if passport.ID == "" || passport.ID != path.Base(sourceDir) || passport.Kind != "component" {
		return componentPassport{}, nil, fmt.Errorf("expected component identity matching sourceDir")
	}
	return passport, raw, nil
}

func readDevelopmentIndex(root *os.Root, sourceDir, identityFile string, versions []string) (string, componentPassport, error) {
	passport, _, err := readPassport(root, sourceDir, identityFile)
	if err != nil {
		return "", componentPassport{}, err
	}
	for _, version := range versions {
		if !slices.Contains(passport.Versions, version) {
			return "", passport, fmt.Errorf("%s/%s is not published", passport.ID, version)
		}
		if _, err := root.ReadFile(path.Join(sourceDir, version, "useVersion.ts")); err != nil {
			return "", passport, err
		}
	}
	template, err := root.ReadFile(path.Join(sourceDir, "index.template.ts"))
	if err != nil {
		return "", passport, err
	}
	index, err := renderIndex(string(template), versions)
	return index, passport, err
}

func prepareDevelopment(frontend, sourceDir, identityFile string) error {
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return err
	}
	defer root.Close()
	passport, _, err := readPassport(root, sourceDir, identityFile)
	if err != nil {
		return err
	}
	index, _, err := readDevelopmentIndex(root, sourceDir, identityFile, passport.Versions)
	if err != nil {
		return err
	}
	destination := path.Join(sourceDir, "index.ts")
	info, err := root.Lstat(destination)
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() {
		return fmt.Errorf("development index is not a regular file")
	}
	temporary := path.Join(sourceDir, ".index-"+rand.Text()+".tmp")
	if err = root.WriteFile(temporary, []byte(index), 0644); err != nil {
		return err
	}
	defer root.Remove(temporary)
	return root.Rename(temporary, destination)
}

func prepare(frontend string, plan copyPlan, identityFile, clientRoot string) error {
	if clientRoot == "" || !fs.ValidPath(clientRoot) || path.Clean(clientRoot) != clientRoot {
		return fmt.Errorf("invalid client root")
	}
	if plan.TargetDir != path.Join(clientRoot, plan.SourceDir) {
		return fmt.Errorf("target must be the application copy of sourceDir")
	}
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return err
	}
	defer root.Close()
	passport, raw, err := readPassport(root, plan.SourceDir, identityFile)
	if err != nil {
		return err
	}
	versions, err := normalizeVersions(plan.Versions)
	if err != nil {
		return err
	}
	for _, version := range versions {
		if !slices.Contains(plan.CopyPaths, version) {
			return fmt.Errorf("%s/%s is missing from copyPaths", passport.ID, version)
		}
	}
	index, _, err := readDevelopmentIndex(root, plan.SourceDir, identityFile, versions)
	if err != nil {
		return err
	}
	var identity map[string]json.RawMessage
	if err = json.Unmarshal(raw, &identity); err != nil {
		return err
	}
	identity["versions"], _ = json.Marshal(versions)
	if !slices.Contains(versions, passport.RecommendedVersion) {
		identity["recommendedVersion"], _ = json.Marshal(versions[0])
	}
	preparedIdentity, err := json.MarshalIndent(identity, "", "  ")
	if err != nil {
		return err
	}

	files := map[string][]byte{"index.ts": []byte(index), identityFile: append(preparedIdentity, '\n'), ownershipFile: []byte(ownership)}
	directories := []string{}
	for _, name := range plan.CopyPaths {
		if !fs.ValidPath(name) || path.Base(name) != name || strings.Contains(name, `\`) {
			return fmt.Errorf("invalid copy path %q", name)
		}
		if name == "index.ts" || name == identityFile || name == "index.template.ts" || name == "prepare.go" || name == "prepare_test.go" || name == ownershipFile || name == ".cta-prepared" {
			continue
		}
		if versionName.MatchString(name) && !slices.Contains(versions, name) {
			continue
		}
		err = fs.WalkDir(root.FS(), path.Join(plan.SourceDir, name), func(file string, entry fs.DirEntry, walkErr error) error {
			if walkErr != nil {
				return walkErr
			}
			if entry.Type()&os.ModeSymlink != 0 {
				return fmt.Errorf("symbolic link in copy: %s", file)
			}
			if entry.IsDir() {
				directories = append(directories, strings.TrimPrefix(file, plan.SourceDir+"/"))
				return nil
			}
			if !entry.Type().IsRegular() {
				return fmt.Errorf("not a regular file: %s", file)
			}
			data, err := root.ReadFile(file)
			if err != nil {
				return err
			}
			files[strings.TrimPrefix(file, plan.SourceDir+"/")] = data
			return nil
		})
		if err != nil {
			return err
		}
	}

	parent := path.Dir(plan.TargetDir)
	parts := strings.Split(plan.TargetDir, "/")
	for i := range parts {
		current := strings.Join(parts[:i+1], "/")
		info, err := root.Lstat(current)
		if os.IsNotExist(err) {
			break
		}
		if err != nil {
			return err
		}
		if !info.IsDir() {
			return fmt.Errorf("expected real directory: %s", current)
		}
	}
	exists := false
	if _, err = root.Lstat(plan.TargetDir); err == nil {
		marker, markerErr := root.ReadFile(path.Join(plan.TargetDir, ownershipFile))
		owned := markerErr == nil && string(marker) == ownership
		if !owned && passport.ID == "CTA" {
			marker, markerErr = root.ReadFile(path.Join(plan.TargetDir, ".cta-prepared"))
			owned = markerErr == nil && string(marker) == "CTA prepare.go\n"
		}
		if !owned {
			return fmt.Errorf("target already exists and is not owned by component prepare.go")
		}
		exists = true
	} else if !os.IsNotExist(err) {
		return err
	}
	if err = root.MkdirAll(parent, 0755); err != nil {
		return err
	}
	staging := path.Join(parent, ".component-prepare-"+rand.Text())
	if err = root.Mkdir(staging, 0755); err != nil {
		return err
	}
	defer root.RemoveAll(staging)
	for _, directory := range directories {
		if err = root.MkdirAll(path.Join(staging, directory), 0755); err != nil {
			return err
		}
	}
	for name, data := range files {
		destination := path.Join(staging, name)
		if err = root.MkdirAll(path.Dir(destination), 0755); err != nil {
			return err
		}
		if err = root.WriteFile(destination, data, 0644); err != nil {
			return err
		}
	}
	previous := staging + "-previous"
	if exists {
		if err = root.Rename(plan.TargetDir, previous); err != nil {
			return err
		}
	}
	if err = root.Rename(staging, plan.TargetDir); err != nil {
		if exists {
			if rollback := root.Rename(previous, plan.TargetDir); rollback != nil {
				return fmt.Errorf("%w; restore: %v", err, rollback)
			}
		}
		return err
	}
	if exists {
		return root.RemoveAll(previous)
	}
	return nil
}

func run() error {
	selected := flag.String("versions", "", "Optional subset of required versions, e.g. v1 or v1,v2")
	development := flag.Bool("development", false, "Regenerate index.ts from every published version")
	flag.Parse()
	if flag.NArg() != 0 {
		return fmt.Errorf("unexpected arguments")
	}
	if *development && *selected != "" {
		return fmt.Errorf("-versions cannot be used with -development")
	}
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		return fmt.Errorf("cannot locate script")
	}
	frontend := filepath.Clean(filepath.Join(filepath.Dir(file), "../../../.."))
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return err
	}
	defer root.Close()
	var config struct {
		Paths       struct{ PagesRoot, ComponentsRoot, ClientRoot string }
		EntityFiles struct{ Identity string }
	}
	data, err := root.ReadFile("src/app/config/project.json")
	if err != nil {
		return err
	}
	if err = json.Unmarshal(data, &config); err != nil {
		return err
	}
	componentID := filepath.Base(filepath.Dir(file))
	sourceDir := path.Join(config.Paths.ComponentsRoot, componentID)
	if *development {
		if err = prepareDevelopment(frontend, sourceDir, config.EntityFiles.Identity); err != nil {
			return err
		}
		fmt.Println("Generated development index:", filepath.Join(frontend, sourceDir, "index.ts"))
		return nil
	}
	data, err = root.ReadFile(path.Join(config.Paths.PagesRoot, "components-required.json"))
	if err != nil {
		return err
	}
	var requirements map[string]copyPlan
	if err = json.Unmarshal(data, &requirements); err != nil {
		return err
	}
	plan, ok := requirements[componentID]
	if !ok {
		return fmt.Errorf("%s is not required by the current pages", componentID)
	}
	if plan.SourceDir != sourceDir {
		return fmt.Errorf("%s sourceDir differs from project.json", componentID)
	}
	if *selected != "" {
		subset := strings.Split(*selected, ",")
		for i, version := range subset {
			subset[i] = strings.TrimSpace(version)
			if !slices.Contains(plan.Versions, subset[i]) {
				return fmt.Errorf("%s is not in the current %s requirements", subset[i], componentID)
			}
		}
		plan.Versions = subset
	}
	if err = prepare(frontend, plan, config.EntityFiles.Identity, config.Paths.ClientRoot); err != nil {
		return err
	}
	fmt.Println("Prepared "+componentID+":", filepath.Join(frontend, plan.TargetDir))
	return nil
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
