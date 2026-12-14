// Copy the application without dependencies or managed component directories into the configured clientRoot.
package main

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"runtime"
	"strings"
)

const applicationOwnershipFile = ".app-prepared"
const applicationOwnership = "mitoderm prepare-app.go\n"

var applicationSkips = map[string]bool{
	".git": true, ".vercel": true, "node_modules": true, "build": true, "dist": true,
}

func legacyComponentOutput(root *os.Root, target string) bool {
	for _, step := range []struct{ directory, child string }{
		{target, "src"},
		{target + "/src", "app"},
		{target + "/src/app", "components"},
	} {
		entries, err := fs.ReadDir(root.FS(), step.directory)
		if err != nil || len(entries) != 1 || entries[0].Name() != step.child || !entries[0].IsDir() {
			return false
		}
	}
	entries, err := fs.ReadDir(root.FS(), target+"/src/app/components")
	if err != nil {
		return false
	}
	for _, entry := range entries {
		if !entry.IsDir() {
			return false
		}
		marker, err := root.ReadFile(path.Join(target, "src/app/components", entry.Name(), ".component-prepared"))
		if err != nil || string(marker) != "component prepare.go\n" {
			return false
		}
	}
	return true
}

func applicationTargetOwned(root *os.Root, target string) (bool, error) {
	marker, err := root.ReadFile(path.Join(target, applicationOwnershipFile))
	if err == nil && string(marker) == applicationOwnership {
		return true, nil
	}
	if !os.IsNotExist(err) {
		return false, nil
	}
	if _, err := root.Lstat(target); os.IsNotExist(err) {
		return false, nil
	}
	return legacyComponentOutput(root, target), nil
}

func prepareApplication(frontend string) error {
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return err
	}
	defer root.Close()
	var config struct {
		Paths struct{ ComponentsRoot, ClientRoot string }
	}
	data, err := root.ReadFile("src/app/config/project.json")
	if err != nil {
		return err
	}
	if err := json.Unmarshal(data, &config); err != nil {
		return err
	}
	componentsRoot := config.Paths.ComponentsRoot
	if componentsRoot == "" || !fs.ValidPath(componentsRoot) {
		return fmt.Errorf("invalid components root")
	}
	target := config.Paths.ClientRoot
	if target == "" || target == "." || !fs.ValidPath(target) || path.Clean(target) != target || strings.Contains(target, `\`) {
		return fmt.Errorf("invalid client root")
	}
	if target == componentsRoot || strings.HasPrefix(target, componentsRoot+"/") || strings.HasPrefix(componentsRoot, target+"/") {
		return fmt.Errorf("client root must not overlap components root")
	}
	owned, err := applicationTargetOwned(root, target)
	if err != nil {
		return err
	}
	if _, err := root.Lstat(target); err == nil && !owned {
		return fmt.Errorf("application target is not owned by prepare-app.go: %s", target)
	} else if err != nil && !os.IsNotExist(err) {
		return err
	}
	managed := map[string]bool{}
	entries, err := fs.ReadDir(root.FS(), componentsRoot)
	if err != nil {
		return err
	}
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		info, err := root.Lstat(path.Join(componentsRoot, entry.Name(), "identity.json"))
		if err == nil && info.Mode().IsRegular() {
			managed[entry.Name()] = true
		} else if err != nil && !os.IsNotExist(err) {
			return err
		}
	}
	if err := root.MkdirAll("build", 0755); err != nil {
		return err
	}
	staging := "build/.app-prepare-" + rand.Text()
	if err := root.Mkdir(staging, 0755); err != nil {
		return err
	}
	defer root.RemoveAll(staging)
	if err := fs.WalkDir(root.FS(), ".", func(name string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if name == "." {
			return nil
		}
		if entry.Type()&os.ModeSymlink != 0 {
			return fmt.Errorf("symbolic link in application copy: %s", name)
		}
		if name == target {
			if entry.IsDir() {
				return fs.SkipDir
			}
			return nil
		}
		parts := strings.Split(name, "/")
		if parts[0] == ".env" || strings.HasPrefix(parts[0], ".env.") || parts[0] == "build" || (len(parts) == 1 && applicationSkips[name]) {
			if entry.IsDir() {
				return fs.SkipDir
			}
			return nil
		}
		if path.Base(name) == ".DS_Store" {
			return nil
		}
		if name == componentsRoot {
			return root.MkdirAll(path.Join(staging, name), 0755)
		}
		if strings.HasPrefix(name, componentsRoot+"/") {
			relative := strings.TrimPrefix(name, componentsRoot+"/")
			id := strings.Split(relative, "/")[0]
			if managed[id] {
				if entry.IsDir() {
					return fs.SkipDir
				}
				return nil
			}
			if !strings.Contains(relative, "/") && relative != "registry.ts" && relative != "moduleStore.ts" {
				return nil
			}
		}
		if entry.IsDir() {
			return root.MkdirAll(path.Join(staging, name), 0755)
		}
		if !entry.Type().IsRegular() {
			return fmt.Errorf("not a regular file: %s", name)
		}
		data, err := root.ReadFile(name)
		if err != nil {
			return err
		}
		info, err := entry.Info()
		if err != nil {
			return err
		}
		return root.WriteFile(path.Join(staging, name), data, info.Mode().Perm())
	}); err != nil {
		return err
	}
	if err := root.WriteFile(path.Join(staging, applicationOwnershipFile), []byte(applicationOwnership), 0644); err != nil {
		return err
	}
	previous := "build/.app-previous-" + rand.Text()
	exists := false
	if _, err := root.Lstat(target); err == nil {
		exists = true
		if err := root.Rename(target, previous); err != nil {
			return err
		}
	} else if !os.IsNotExist(err) {
		return err
	}
	if parent := path.Dir(target); parent != "." {
		if err := root.MkdirAll(parent, 0755); err != nil {
			return err
		}
	}
	if err := root.Rename(staging, target); err != nil {
		if exists {
			if rollback := root.Rename(previous, target); rollback != nil {
				return fmt.Errorf("%w; restore: %v", err, rollback)
			}
		}
		return err
	}
	if exists {
		if err := root.RemoveAll(previous); err != nil {
			return err
		}
	}
	fmt.Println("Prepared application:", filepath.Join(frontend, target))
	return nil
}

func main() {
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		fmt.Fprintln(os.Stderr, "cannot locate script")
		os.Exit(1)
	}
	frontend := filepath.Clean(filepath.Join(filepath.Dir(file), "../.."))
	if err := prepareApplication(frontend); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
