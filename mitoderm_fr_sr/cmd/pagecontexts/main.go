// Command pagecontexts добавляет недостающий контекст страниц, не меняя существующие файлы.
package main

import (
	"flag"
	"fmt"
	"mitoderm.local/service/internal/agentcontext"
	"mitoderm.local/service/internal/projectconfig"
	"os"
)

func main() {
	frontend := flag.String("frontend", "", "корень frontend-проекта с project.json")
	flag.Parse()
	if *frontend == "" {
		fmt.Fprintln(os.Stderr, "use -frontend <directory>")
		os.Exit(2)
	}
	count, err := agentcontext.EnsureMissingFor(*frontend, projectconfig.PageKind)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Printf("Created %d missing page contexts\n", count)
}
