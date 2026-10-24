// Command publishversion регистрирует готовую нейтральную версию, не меняя default.
package main

import (
	"flag"
	"fmt"
	"mitoderm.local/service/internal/componentbuilder"
	"os"
)

func main() {
	id := flag.String("component", "", "ID компонента")
	version := flag.String("version", "", "vN")
	flag.Parse()
	if err := componentbuilder.RegisterVersion("../mitoderm_fr", *id, *version); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Println("Registered", *id, *version)
}
