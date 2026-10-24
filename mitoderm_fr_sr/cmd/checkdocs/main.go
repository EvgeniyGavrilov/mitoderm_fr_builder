// Command checkdocs проверяет документацию; флаг --write-navigation обновляет навигацию.
package main

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"

	"mitoderm.local/service/internal/doccheck"
)

func main() {
	write := flag.Bool("write-navigation", false, "обновить блоки навигации Markdown")
	flag.Parse()
	if flag.NArg() != 0 {
		fmt.Fprintln(os.Stderr, "unexpected arguments")
		os.Exit(2)
	}
	cwd, err := os.Getwd()
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	root, err := repositoryRoot(cwd)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	report, err := doccheck.Check(root, *write)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	for _, problem := range report.Problems {
		fmt.Println(problem)
	}
	if len(report.Problems) > 0 {
		fmt.Printf("%d errors in %d Markdown documents\n", len(report.Problems), report.Count)
		os.Exit(1)
	}
	fmt.Printf("OK: %d Markdown documents; local links and reciprocal navigation verified\n", report.Count)
}

// Ищем монорепозиторий вверх от рабочей папки, независимо от расположения бинарника.
func repositoryRoot(start string) (string, error) {
	for directory := start; ; directory = filepath.Dir(directory) {
		if isDirectory(filepath.Join(directory, "mitoderm_fr")) && isDirectory(filepath.Join(directory, "mitoderm_fr_sr")) {
			return directory, nil
		}
		if filepath.Dir(directory) == directory {
			return "", fmt.Errorf("cannot find Mitoderm repository from %s", start)
		}
	}
}

func isDirectory(path string) bool {
	info, err := os.Stat(path)
	return err == nil && info.IsDir()
}
