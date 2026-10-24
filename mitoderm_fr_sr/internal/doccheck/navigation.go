package doccheck

import (
	"path"
	"strings"
)

// Приоритет определяет одну входную инструкцию раздела, без циклов между соседями.
var primary = []string{"README.md", "GUIDELINES.md", "AGENTS.md", "GUIDELINE.md"}

func parentFor(file string, files map[string]bool) string {
	if file == "README.md" {
		return ""
	}
	for folder := path.Dir(file); ; folder = path.Dir(folder) {
		for rank, name := range primary {
			candidate := path.Join(folder, name)
			if candidate == file || !files[candidate] {
				continue
			}
			if folder == path.Dir(file) {
				fileRank := -1
				for i, entry := range primary {
					if entry == path.Base(file) {
						fileRank = i
						break
					}
				}
				if fileRank >= 0 && rank > fileRank {
					continue
				}
			}
			return candidate
		}
		if folder == "." {
			break
		}
	}
	return "README.md"
}

// relativeLink работает с путями репозитория, всегда используя / в Markdown.
func relativeLink(from, to string) string {
	source := strings.Split(path.Dir(from), "/")
	if len(source) == 1 && source[0] == "." {
		source = nil
	}
	target := strings.Split(to, "/")
	for len(source) > 0 && len(target) > 0 && source[0] == target[0] {
		source = source[1:]
		target = target[1:]
	}
	result := make([]string, len(source))
	for i := range result {
		result[i] = ".."
	}
	return strings.Join(append(result, target...), "/")
}

func navigationBlocks(files []string) map[string]string {
	available := map[string]bool{}
	for _, file := range files {
		available[file] = true
	}
	parents := map[string]string{}
	for _, file := range files {
		parents[file] = parentFor(file, available)
	}
	blocks := map[string]string{}
	for _, file := range files {
		lines := []string{navStart}
		if parent := parents[file]; parent != "" {
			lines = append(lines, "[Родительский раздел]("+relativeLink(file, parent)+")", "")
		}
		var children []string
		for _, child := range files {
			if parents[child] == file {
				children = append(children, child)
			}
		}
		if len(children) > 0 {
			lines = append(lines, "Дочерние документы:", "")
			for _, child := range children {
				relative := relativeLink(file, child)
				lines = append(lines, "- ["+relative+"]("+relative+")")
			}
		}
		blocks[file] = strings.Join(append(lines, navEnd), "\n")
	}
	return blocks
}
