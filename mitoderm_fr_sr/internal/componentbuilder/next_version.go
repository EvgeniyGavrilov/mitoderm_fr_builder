package componentbuilder

import (
	"errors"
	"fmt"
	"io/fs"
	"mitoderm.local/service/internal/entityversion"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"path"
	"regexp"
	"strconv"
	"strings"
)

var numberedVersion = regexp.MustCompile(`^v[1-9][0-9]*$`)

// NextVersion возвращает следующий номер по всем существующим версиям, без создания копии.
func NextVersion(frontend, id string) (string, error) {
	return NextEntityVersion(frontend, projectconfig.ComponentKind, id)
}

func NextEntityVersion(frontend string, kind projectconfig.EntityKind, id string) (string, error) {
	renameMu.Lock()
	defer renameMu.Unlock()
	if !regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]{0,127}$`).MatchString(id) {
		return "", fmt.Errorf("invalid component")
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
	base, err := config.EntityRoot(kind)
	if err != nil {
		return "", err
	}
	folder := path.Join(base, id)
	if err := checkNoSymlinks(root, folder); err != nil {
		return "", err
	}
	entries, err := fs.ReadDir(root.FS(), folder)
	if err != nil {
		return "", err
	}
	next, err := versionAfter(entries)
	if err != nil {
		return "", err
	}
	passport, err := entityversion.New(frontend).Read(kind, id)
	if err != nil && !errors.Is(err, entityversion.ErrUnmigrated) {
		return "", err
	}
	if err == nil {
		floor, _ := strconv.Atoi(next[1:])
		if passport.NextVersionNumber > floor {
			next = fmt.Sprintf("v%d", passport.NextVersionNumber)
		}
	}
	return next, nil
}

// Общий алгоритм для подписи chip и фактического копирования; v10 больше v2.
func versionAfter(entries []fs.DirEntry) (string, error) {
	maximum := 0
	for _, entry := range entries {
		if !numberedVersion.MatchString(entry.Name()) {
			continue
		}
		number, err := strconv.Atoi(strings.TrimPrefix(entry.Name(), "v"))
		if err != nil {
			return "", err
		}
		if number > maximum {
			maximum = number
		}
	}
	if maximum == int(^uint(0)>>1) {
		return "", fmt.Errorf("version number exhausted")
	}
	return fmt.Sprintf("v%d", maximum+1), nil
}
