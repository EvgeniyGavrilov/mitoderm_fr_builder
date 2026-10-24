// Command migrateversions переводит существующие сущности и шаблоны на JSON-паспорта.
package main

import (
	"flag"
	"fmt"
	"mitoderm.local/service/internal/entityversion"
	"os"
)

func main() {
	frontend := flag.String("frontend", "", "корень frontend")
	flag.Parse()
	if *frontend == "" {
		fmt.Fprintln(os.Stderr, "use -frontend <directory>")
		os.Exit(2)
	}
	if err := entityversion.Migrate(*frontend); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Println("Version passports migrated")
}
