package routing

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
)

var namePattern = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_-]{0,127}$`)
var pathPattern = regexp.MustCompile(`^(\*|/|([A-Za-z0-9_-]+|:[A-Za-z_][A-Za-z0-9_]*)(/([A-Za-z0-9_-]+|:[A-Za-z_][A-Za-z0-9_]*))*)?$`)
var parameterPattern = regexp.MustCompile(`:[A-Za-z_][A-Za-z0-9_]*`)

func parameters(path string) []string { return parameterPattern.FindAllString(path, -1) }

type node struct {
	ID       string  `json:"id"`
	Label    string  `json:"label"`
	Path     *string `json:"path"`
	Index    bool    `json:"index"`
	PageID   string  `json:"pageId"`
	LayoutID string  `json:"layoutId"`
	Children []node  `json:"children"`
}

func validate(data []byte) error {
	var nodes []node
	if err := json.Unmarshal(data, &nodes); err != nil {
		return err
	}
	ids, urls := map[string]bool{}, map[string]bool{}
	var visit func(node, string, int) error
	visit = func(n node, parent string, depth int) error {
		if n.ID == "" || ids[n.ID] {
			return fmt.Errorf("Duplicate or missing route ID")
		}
		ids[n.ID] = true
		if !namePattern.MatchString(n.Label) {
			return fmt.Errorf("Use a folder-style name: letters, numbers, underscore or hyphen")
		}
		path := ""
		if n.Path != nil {
			path = *n.Path
		}
		if !pathPattern.MatchString(path) || (depth > 0 && strings.HasPrefix(path, "/")) {
			return fmt.Errorf("Use a relative route path")
		}
		if n.Index && (n.Path != nil || len(n.Children) > 0 || n.PageID == "") {
			return fmt.Errorf("Invalid index route")
		}
		if !n.Index && n.Path == nil && n.LayoutID == "" {
			return fmt.Errorf("Missing route path")
		}
		if n.PageID != "" && n.LayoutID != "" {
			return fmt.Errorf("Choose page or layout")
		}
		if n.PageID == "" && len(n.Children) == 0 {
			return fmt.Errorf("Empty route branch")
		}
		if path == "*" && len(n.Children) > 0 {
			return fmt.Errorf("Wildcard cannot have children")
		}
		url := strings.TrimRight(parent, "/") + "/" + path
		if path == "/" {
			url = "/"
		}
		if n.PageID != "" {
			pattern := strings.ToLower(strings.TrimRight(parameterPattern.ReplaceAllString(url, ":param"), "/"))
			if urls[pattern] {
				return fmt.Errorf("URL already exists: %s", url)
			}
			urls[pattern] = true
		}
		for _, child := range n.Children {
			if err := visit(child, url, depth+1); err != nil {
				return err
			}
		}
		return nil
	}
	for _, n := range nodes {
		if err := visit(n, "", 0); err != nil {
			return err
		}
	}
	return nil
}
