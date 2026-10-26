package componentbuilder

import (
	"bytes"
	"encoding/json"
	"fmt"
	"mitoderm.local/service/internal/entityversion"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"path"
	"regexp"
	"strings"
)

// RegisterPageVersion копирует только известную запись фасада и её импорты.
// Содержимое Page и словарей создаёт агент; регистрацию и паспорт изменяет Go.
func RegisterPageVersion(frontend, id, source, version string) error {
	renameMu.Lock()
	defer renameMu.Unlock()
	config, err := projectconfig.Load(frontend)
	if err != nil {
		return err
	}
	loc, err := config.LocateVersion(projectconfig.PageKind, id, version)
	if err != nil {
		return err
	}
	if !numberedVersion.MatchString(source) {
		return fmt.Errorf("invalid source version")
	}
	data, err := readList(frontend, path.Join(loc.VersionRoot, config.EntityFiles.VersionManifest))
	if err != nil {
		return err
	}
	var manifest projectconfig.Version
	if err = json.Unmarshal(data, &manifest); err != nil {
		return err
	}
	if manifest.Version != version {
		return fmt.Errorf("version metadata mismatch")
	}
	passport, err := entityversion.New(frontend).Read(projectconfig.PageKind, id)
	if err != nil {
		return err
	}
	// Validate before mutating index; target is not published yet.
	versions := append([]string{}, passport.Versions...)
	found := false
	for _, v := range versions {
		found = found || v == version
	}
	if !found {
		versions = append(versions, version)
	}
	candidate := projectconfig.Entity{SchemaVersion: 1, ID: id, Kind: "page", Name: id, RecommendedVersion: passport.RecommendedVersion, Versions: versions, NextVersionNumber: passport.NextVersionNumber}
	if err = manifest.Validate(candidate); err != nil {
		return err
	}
	if _, err = readList(frontend, path.Join(loc.VersionRoot, manifest.Entry)); err != nil {
		return err
	}
	index := path.Join(loc.EntityRoot, "index.ts")
	before, err := readList(frontend, index)
	if err != nil {
		return err
	}
	next, err := extendPageFacade(string(before), source, version)
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return err
	}
	defer root.Close()
	latest, err := root.ReadFile(index)
	if err != nil {
		return err
	}
	if !bytes.Equal(latest, before) {
		return fmt.Errorf("page facade changed during publication")
	}
	if err = replace(root, index, []byte(next)); err != nil {
		return err
	}
	if err = entityversion.New(frontend).Publish(projectconfig.PageKind, id, version); err != nil {
		if rollback := replace(root, index, before); rollback != nil {
			return fmt.Errorf("%w; rollback: %v", err, rollback)
		}
		return err
	}
	return nil
}

// Ограниченная грамматика фасада: namespace spread либо Component/dictionary с именованными импортами.
func extendPageFacade(index, source, target string) (string, error) {
	match := versionMap.FindStringSubmatchIndex(index)
	if match == nil {
		return "", fmt.Errorf("unsupported page facade")
	}
	body := index[match[4]:match[5]]
	if regexp.MustCompile(`\b` + target + `\s*:`).MatchString(body) {
		return index, nil
	}
	entryPattern := regexp.MustCompile(`\b` + source + `\s*:\s*\{[^{}]*\}`)
	entry := entryPattern.FindString(body)
	if entry == "" {
		return "", fmt.Errorf("source version missing from page facade")
	}
	imports := regexp.MustCompile(`(?m)^import\s+(\*\s+as\s+\w+|\{[^}\n]+\})\s+from\s+["']\./`+source+`/([^"'\n]+)["'];?`).FindAllStringSubmatch(index, -1)
	if len(imports) == 0 {
		return "", fmt.Errorf("page imports not supported")
	}
	cloned := entry[strings.Index(entry, ":")+1:]
	lines := []string{}
	for _, imp := range imports {
		declaration := imp[1]
		if strings.HasPrefix(declaration, "*") {
			old := strings.Fields(declaration)[2]
			alias := "Page" + target + old
			cloned = regexp.MustCompile(`\b`+old+`\b`).ReplaceAllString(cloned, alias)
			declaration = "* as " + alias
		} else {
			names := strings.Split(strings.Trim(declaration, "{} "), ",")
			for i, name := range names {
				parts := strings.Fields(strings.TrimSpace(name))
				if len(parts) != 1 && (len(parts) != 3 || parts[1] != "as") {
					return "", fmt.Errorf("unsupported page import")
				}
				old := parts[len(parts)-1]
				alias := "Page" + target + old
				cloned = regexp.MustCompile(`\b`+old+`\b`).ReplaceAllString(cloned, alias)
				names[i] = parts[0] + " as " + alias
			}
			declaration = "{ " + strings.Join(names, ", ") + " }"
		}
		lines = append(lines, "import "+declaration+" from \"./"+target+"/"+imp[2]+"\";")
	}
	cloned = target + ":" + cloned
	body = strings.TrimRight(body, " \t\r\n,") + ",\n  " + cloned + ",\n"
	return strings.Join(lines, "\n") + "\n" + index[:match[4]] + body + index[match[5]:], nil
}
