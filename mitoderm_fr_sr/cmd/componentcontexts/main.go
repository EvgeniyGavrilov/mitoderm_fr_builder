// Command componentcontexts заполняет отсутствующие контексты, сохраняя существующие.
package main

import (
	"fmt"
	"mitoderm.local/service/internal/agentcontext"
	"os"
)

func main() {
	count, err := agentcontext.EnsureMissing("../mitoderm_fr")
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Printf("Created %d missing agent contexts\n", count)
}
