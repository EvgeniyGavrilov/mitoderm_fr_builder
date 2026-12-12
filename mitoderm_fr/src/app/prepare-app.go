// Copy the application without dependencies or managed component directories into build/components-test.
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

const applicationTarget = "build/components-test"
const applicationOwnershipFile = ".app-prepared"
const applicationOwnership = "mitoderm prepare-app.go\n"

var applicationSkips = map[string]bool{
	".git": true, "node_modules": true, "build": true, "dist": true,
}

func legacyComponentOutput(root *os.Root) bool {
	for _, step := range []struct{ directory, child string }{
		{applicationTarget, "src"},
		{applicationTarget + "/src", "app"},
		{applicationTarget + "/src/app", "components"},
	} {
		entries, err := fs.ReadDir(root.FS(), step.directory)
		if err != nil || len(entries) != 1 || entries[0].Name() != step.child || !entries[0].IsDir() {
			return false
		}
	}
	entries, err := fs.ReadDir(root.FS(), applicationTarget+"/src/app/components")
	if err != nil {
		return false
	}
	for _, entry := range entries {
		if !entry.IsDir() {
			return false
		}
		marker, err := root.ReadFile(path.Join(applicationTarget, "src/app/components", entry.Name(), ".component-prepared"))
		if err != nil || string(marker) != "component prepare.go\n" {
			return false
		}
	}
	return true
}

func applicationTargetOwned(root *os.Root) (bool, error) {
	marker, err := root.ReadFile(path.Join(applicationTarget, applicationOwnershipFile))
	if err == nil && string(marker) == applicationOwnership {
		return true, nil
	}
	if !os.IsNotExist(err) {
		return false, nil
	}
	if _, err := root.Lstat(applicationTarget); os.IsNotExist(err) {
		return false, nil
	}
	return legacyComponentOutput(root), nil
}

func prepareApplication(frontend string) error {
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return err
	}
	defer root.Close()
	owned, err := applicationTargetOwned(root)
	if err != nil {
		return err
	}
	if _, err := root.Lstat(applicationTarget); err == nil && !owned {
		return fmt.Errorf("application target is not owned by prepare-app.go: %s", applicationTarget)
	} else if err != nil && !os.IsNotExist(err) {
		return err
	}
	var config struct {
		Paths struct{ ComponentsRoot string }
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
		parts := strings.Split(name, "/")
		if parts[0] == "build" || (len(parts) == 1 && applicationSkips[name]) {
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
	if _, err := root.Lstat(applicationTarget); err == nil {
		exists = true
		if err := root.Rename(applicationTarget, previous); err != nil {
			return err
		}
	} else if !os.IsNotExist(err) {
		return err
	}
	if err := root.Rename(staging, applicationTarget); err != nil {
		if exists {
			if rollback := root.Rename(previous, applicationTarget); rollback != nil {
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
	fmt.Println("Prepared application:", filepath.Join(frontend, applicationTarget))
}
