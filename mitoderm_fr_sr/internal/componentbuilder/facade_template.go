package componentbuilder

import (
	"fmt"
	"slices"
	"strings"
)

func facadeSectionRange(lines []string, name string) (int, int, error) {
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

func fillFacadeSection(source, name string, body []string) (string, error) {
	lines := strings.Split(source, "\n")
	start, end, err := facadeSectionRange(lines, name)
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

func renderComponentIndex(template string, versions []string) (string, error) {
	versions = slices.Clone(versions)
	if len(versions) == 0 {
		return "", fmt.Errorf("no component versions selected")
	}
	for _, version := range versions {
		if !numberedVersion.MatchString(version) {
			return "", fmt.Errorf("invalid component version %q", version)
		}
	}
	slices.SortFunc(versions, func(a, b string) int {
		if len(a) != len(b) {
			return len(a) - len(b)
		}
		return strings.Compare(a, b)
	})
	versions = slices.Compact(versions)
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
		var err error
		result, err = fillFacadeSection(result, section, body)
		if err != nil {
			return "", err
		}
	}
	return strings.ReplaceAll(result, "{{firstVersion}}", versions[0]), nil
}
