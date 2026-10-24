// Package doccheck проверяет ссылки Markdown и двустороннюю навигацию разделов.
// Без явного writeNavigation пакет ничего не записывает; сеть не используется.
package doccheck

import (
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"unicode"
	"unicode/utf8"
)

const navStart = "<!-- docs-nav:start -->"
const navEnd = "<!-- docs-nav:end -->"

var navigation = regexp.MustCompile(`(?s)<!-- docs-nav:start -->.*?<!-- docs-nav:end -->`)

// Report отделяет проблемы документации от ошибок чтения файлов/запуска.
type Report struct {
	Count    int
	Problems []string
}

// Check проверяет дерево root, при необходимости обновляя только блоки навигации.
func Check(root string, writeNavigation bool) (Report, error) {
	root, err := filepath.Abs(root)
	if err != nil {
		return Report{}, err
	}
	root, err = filepath.EvalSymlinks(root)
	if err != nil {
		return Report{}, err
	}
	files, err := documents(root)
	if err != nil {
		return Report{}, err
	}
	if _, err := os.Stat(filepath.Join(root, "README.md")); err != nil {
		return Report{}, fmt.Errorf("root README.md: %w", err)
	}
	blocks := navigationBlocks(files)
	report := Report{Count: len(files)}
	for _, file := range files {
		full := filepath.Join(root, filepath.FromSlash(file))
		data, err := os.ReadFile(full)
		if err != nil {
			return report, err
		}
		if !utf8.Valid(data) {
			return report, fmt.Errorf("%s: expected UTF-8", file)
		}
		text := string(data)
		if writeNavigation {
			// Содержимое сохраняем; заменяем только навигацию и конечные пробелы, как в прежнем скрипте.
			clean := strings.TrimRightFunc(navigation.ReplaceAllString(text, ""), unicode.IsSpace)
			text = clean + "\n\n" + blocks[file] + "\n"
			if text != string(data) {
				if err := os.WriteFile(full, []byte(text), 0644); err != nil {
					return report, err
				}
			}
		}
		if navigation.FindString(text) != blocks[file] {
			report.Problems = append(report.Problems, file+": missing/stale parent-child navigation")
		}
		report.Problems = append(report.Problems, checkLinks(root, file, text)...)
	}
	return report, nil
}

// Каталоги зависимостей, сборки и приватного runtime не являются документацией проекта.
var excluded = map[string]bool{
	".git": true, ".git-backups": true, "node_modules": true, "dist": true, "agent-data": true,
	".agent-context": true, ".tools": true, "bin": true, ".cache": true, "__pycache__": true,
}

func documents(root string) ([]string, error) {
	var files []string
	err := filepath.WalkDir(root, func(path string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.IsDir() && path != root && excluded[entry.Name()] {
			return fs.SkipDir
		}
		// Не изменяем документы через символическую ссылку и не обходим связанные каталоги.
		if entry.Type()&os.ModeSymlink != 0 {
			return nil
		}
		if !entry.IsDir() && strings.HasSuffix(entry.Name(), ".md") {
			relative, err := filepath.Rel(root, path)
			if err != nil {
				return err
			}
			files = append(files, filepath.ToSlash(relative))
		}
		return nil
	})
	sort.Strings(files)
	return files, err
}
