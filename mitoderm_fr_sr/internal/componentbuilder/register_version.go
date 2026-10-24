package componentbuilder

import (
	"bytes"
	"errors"
	"fmt"
	"mitoderm.local/service/internal/entityversion"
	"os"
	"path"
	"regexp"
	"strings"

	"mitoderm.local/service/internal/projectconfig"
)

var versionMap = regexp.MustCompile(`(?s)(const versions\s*=\s*\(\)\s*=>\s*\(\{)(.*?)(\}\);)`)
var neutralEntry = regexp.MustCompile(`v[1-9][0-9]*\s*:\s*\{\s*Component\s*:\s*[A-Za-z_$][A-Za-z0-9_$]*\s*,\s*dictionary(?:\s*:\s*[A-Za-z_$][A-Za-z0-9_$]*)?\s*\}`)

// RegisterVersion расширяет только известный нейтральный фасад, сохраняя его props и экспорты.
// Неизвестная структура отклоняется без записи; произвольный TypeScript не переписывается.
func RegisterVersion(frontend, id, version string) error {
	renameMu.Lock()
	defer renameMu.Unlock()
	if !regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]{0,127}$`).MatchString(id) || !regexp.MustCompile(`^v[1-9][0-9]*$`).MatchString(version) {
		return fmt.Errorf("invalid component or version")
	}
	config, err := projectconfig.Load(frontend)
	if err != nil {
		return err
	}
	folder := path.Join(config.Paths.ComponentsRoot, id)
	for _, file := range []string{"Component.tsx", "Component.dict.ts"} {
		if _, err := readList(frontend, path.Join(folder, version, file)); err != nil {
			return err
		}
	}
	indexPath := path.Join(folder, "index.ts")
	before, err := readList(frontend, indexPath)
	if err != nil {
		return err
	}
	source := string(before)
	location := versionMap.FindStringSubmatchIndex(source)
	if location == nil {
		return fmt.Errorf("unsupported versions facade for %s", id)
	}
	body := source[location[4]:location[5]]
	remainder := neutralEntry.ReplaceAllString(body, "")
	if strings.Trim(remainder, " \t\r\n,") != "" {
		return fmt.Errorf("unsupported version entries for %s", id)
	}
	if regexp.MustCompile(`\b` + regexp.QuoteMeta(version) + `\s*:`).MatchString(body) {
		return publishPassport(frontend, id, version)
	}
	alias := "Registered" + strings.ToUpper(version[:1]) + version[1:]
	if strings.Contains(source, alias+"Component") || strings.Contains(source, alias+"Dictionary") {
		return fmt.Errorf("version import alias conflict")
	}
	body = strings.TrimRight(body, " \t\r\n,")
	if strings.TrimSpace(body) != "" {
		body += ","
	}
	body += " " + version + ": { Component: " + alias + "Component, dictionary: " + alias + "Dictionary } "
	next := "import { Component as " + alias + "Component } from \"./" + version + "/Component\";\nimport { dictionary as " + alias + "Dictionary } from \"./" + version + "/Component.dict\";\n" + source[:location[4]] + body + source[location[5]:]
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return err
	}
	defer root.Close()
	current, err := root.ReadFile(indexPath)
	if err != nil {
		return err
	}
	if !bytes.Equal(current, before) {
		return fmt.Errorf("component index changed during registration")
	}
	if err := replace(root, indexPath, []byte(next)); err != nil {
		return err
	}
	if err := publishPassport(frontend, id, version); err != nil {
		if rollbackErr := replace(root, indexPath, before); rollbackErr != nil {
			return fmt.Errorf("%w; rollback: %v", err, rollbackErr)
		}
		return err
	}
	return nil
}

// Старые тестовые проекты без паспорта остаются совместимыми до миграции.
func publishPassport(frontend, id, version string) error {
	store := entityversion.New(frontend)
	if _, err := store.Read(projectconfig.ComponentKind, id); errors.Is(err, entityversion.ErrUnmigrated) {
		return nil
	} else if err != nil {
		return err
	}
	return store.Publish(projectconfig.ComponentKind, id, version)
}
