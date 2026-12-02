package componentbuilder

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"mitoderm.local/service/internal/componentareas"
	"mitoderm.local/service/internal/entityversion"
	"os"
	"path"
	"regexp"
	"strings"

	"mitoderm.local/service/internal/agentcontext"
	"mitoderm.local/service/internal/projectconfig"
)

// PrepareVersion готовит копию, но не регистрирует её в index.ts и не меняет default.
// Исходная версия остаётся неизменной. Ошибка до публикации удаляет временную папку.
func PrepareVersion(frontend, id, source string) (string, error) {
	return PrepareEntityVersion(frontend, projectconfig.ComponentKind, id, source, "")
}

// PrepareVersionOnce uses a receipt inside the published directory to reuse a completed copy.
func PrepareVersionOnce(frontend, id, source, operation string) (string, error) {
	if !regexp.MustCompile(`^[a-fA-F0-9-]{36}$`).MatchString(operation) {
		return "", fmt.Errorf("invalid operation id")
	}
	return PrepareEntityVersion(frontend, projectconfig.ComponentKind, id, source, operation)
}

type versionReceipt struct {
	OperationID   string `json:"operationId"`
	SourceVersion string `json:"sourceVersion"`
}

const versionReceiptFile = ".prepare-operation.json"

// PrepareEntityVersion копирует версию заданного типа; корень определяется картой проекта.
func PrepareEntityVersion(frontend string, kind projectconfig.EntityKind, id, source, operation string) (string, error) {
	if operation != "" && !regexp.MustCompile(`^[a-fA-F0-9-]{36}$`).MatchString(operation) {
		return "", fmt.Errorf("invalid operation id")
	}
	renameMu.Lock()
	defer renameMu.Unlock()
	unlockAreas := componentareas.LockDocuments()
	defer unlockAreas()
	if !regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]{0,127}$`).MatchString(id) || !regexp.MustCompile(`^v[1-9][0-9]*$`).MatchString(source) {
		return "", fmt.Errorf("invalid component or version")
	}
	config, err := projectconfig.Load(frontend)
	if err != nil {
		return "", err
	}
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return "", err
	}
	defer root.Close()
	location, err := config.LocateVersion(kind, id, source)
	if err != nil {
		return "", err
	}
	folder := location.EntityRoot
	sourcePath := path.Join(folder, source)
	if err := checkNoSymlinks(root, sourcePath); err != nil {
		return "", err
	}
	identity, err := readList(frontend, path.Join(folder, config.EntityFiles.Identity))
	if err != nil {
		return "", err
	}
	var record struct{ ID string }
	if json.Unmarshal(identity, &record) != nil || record.ID != id {
		return "", fmt.Errorf("identity mismatch")
	}
	entries, err := fs.ReadDir(root.FS(), folder)
	if err != nil {
		return "", err
	}
	for _, entry := range entries {
		if !regexp.MustCompile(`^v[1-9][0-9]*$`).MatchString(entry.Name()) {
			continue
		}
		if operation != "" {
			receiptPath := path.Join(folder, entry.Name(), versionReceiptFile)
			data, readErr := readList(frontend, receiptPath)
			if readErr == nil {
				var receipt versionReceipt
				if json.Unmarshal(data, &receipt) != nil {
					return "", fmt.Errorf("invalid version operation receipt")
				}
				if receipt.OperationID == operation {
					if receipt.SourceVersion != source {
						return "", fmt.Errorf("operation belongs to a different source")
					}
					return entry.Name(), nil
				}
			} else if !os.IsNotExist(readErr) {
				return "", readErr
			}
		}
	}
	target, err := versionAfter(entries)
	if err != nil {
		return "", err
	}
	store := entityversion.New(frontend)
	if passport, passportErr := store.Read(kind, id); passportErr == nil {
		found := false
		for _, version := range passport.Versions {
			found = found || version == source
		}
		if !found {
			return "", fmt.Errorf("source version is not published")
		}
		target, err = store.Reserve(kind, id)
		if err != nil {
			return "", err
		}
	} else if !errors.Is(passportErr, entityversion.ErrUnmigrated) {
		return "", passportErr
	}
	files := map[string][]byte{}
	err = fs.WalkDir(root.FS(), sourcePath, func(file string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.Type()&fs.ModeSymlink != 0 {
			return fmt.Errorf("version contains symlink: %s", file)
		}
		if entry.IsDir() {
			return nil
		}
		data, err := root.ReadFile(file)
		if err != nil {
			return err
		}
		files[strings.TrimPrefix(file, sourcePath+"/")] = data
		return nil
	})
	if err != nil {
		return "", err
	}
	if data, exists := files[config.EntityFiles.VersionManifest]; exists {
		var metadata map[string]any
		if err := json.Unmarshal(data, &metadata); err != nil {
			return "", err
		}
		metadata["version"] = target
		files[config.EntityFiles.VersionManifest], err = json.MarshalIndent(metadata, "", "  ")
		if err != nil {
			return "", err
		}
	}
	delete(files, versionReceiptFile)
	if operation != "" {
		receipt, err := json.Marshal(versionReceipt{OperationID: operation, SourceVersion: source})
		if err != nil {
			return "", err
		}
		files[versionReceiptFile] = receipt
	}
	contextName := config.EntityFiles.AgentContext
	if kind == projectconfig.ComponentKind {
		files[contextName], err = agentcontext.Rebind(files[contextName], id, target)
	} else {
		files[contextName], err = agentcontext.RebindFor(config, kind, files[contextName], id, target)
	}
	if err != nil {
		return "", err
	}
	temporary, err := os.MkdirTemp(path.Join(frontend, folder), ".version-prepare-")
	if err != nil {
		return "", err
	}
	temporaryPath := path.Join(folder, path.Base(temporary))
	defer root.RemoveAll(temporaryPath)
	for file, data := range files {
		targetFile := path.Join(temporaryPath, file)
		if err := root.MkdirAll(path.Dir(targetFile), 0755); err != nil {
			return "", err
		}
		if err := root.WriteFile(targetFile, data, 0644); err != nil {
			return "", err
		}
	}
	destination := path.Join(folder, target)
	if _, err := root.Lstat(destination); err == nil {
		return "", fmt.Errorf("version already exists")
	} else if !os.IsNotExist(err) {
		return "", err
	}
	if err := root.Rename(temporaryPath, destination); err != nil {
		return "", err
	}
	return target, nil
}
