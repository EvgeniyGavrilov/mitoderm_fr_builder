package doccheck

import (
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

var markdownLink = regexp.MustCompile(`\[[^\]\n]*\]\((<[^>]+>|[^)\s]+)(?:\s+"[^"]*")?\)`)

// fencedExamples исключает примеры в блоках ```/~~~: это не реальные ссылки документа.
func fencedExamples(text string) string {
	var prose []string
	fence := ""
	for _, line := range strings.Split(text, "\n") {
		trimmed := strings.TrimLeft(line, " ")
		if len(line)-len(trimmed) <= 3 && (strings.HasPrefix(trimmed, "```") || strings.HasPrefix(trimmed, "~~~")) {
			marker := trimmed[:1]
			count := 0
			for count < len(trimmed) && trimmed[count:count+1] == marker {
				count++
			}
			if fence == "" {
				fence = strings.Repeat(marker, count)
			} else if strings.HasPrefix(trimmed, fence) && strings.TrimSpace(trimmed[count:]) == "" {
				fence = ""
			}
			continue
		}
		if fence == "" {
			prose = append(prose, line)
		}
	}
	return strings.Join(prose, "\n")
}

func checkLinks(root, file, text string) []string {
	var problems []string
	for _, match := range markdownLink.FindAllStringSubmatch(fencedExamples(text), -1) {
		href := strings.Trim(match[1], "<>")
		parsed, err := url.Parse(href)
		if err != nil {
			problems = append(problems, file+": invalid local link "+href)
			continue
		}
		if parsed.Scheme != "" || strings.HasPrefix(href, "#") || strings.HasPrefix(href, "//") {
			continue
		}
		link := parsed.Path // net/url уже декодировал %20 и другие escape-последовательности.
		if link == "" || strings.ContainsAny(link, "<>") {
			continue
		}
		target := link
		if !filepath.IsAbs(target) {
			target = filepath.Join(root, filepath.Dir(filepath.FromSlash(file)), filepath.FromSlash(link))
		}
		target, err = filepath.EvalSymlinks(target)
		if err == nil {
			var relative string
			relative, err = filepath.Rel(root, target)
			if err == nil && (relative == ".." || strings.HasPrefix(relative, ".."+string(os.PathSeparator))) {
				err = os.ErrPermission
			}
		}
		if err == nil {
			_, err = os.Stat(target)
		}
		if err != nil {
			problems = append(problems, file+": broken local link "+href)
		}
	}
	return problems
}
