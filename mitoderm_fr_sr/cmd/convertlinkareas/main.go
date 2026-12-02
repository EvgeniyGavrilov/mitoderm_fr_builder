// Command convertlinkareas prepares an image-free layer from legacy component settings.
// It prints a document to stdout; it never edits the source or saves a layer.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"os"

	"mitoderm.local/service/internal/componentareas"
)

func run(args []string, out io.Writer) error {
	flags := flag.NewFlagSet("convertlinkareas", flag.ContinueOnError)
	source := flags.String("source", "", "path to legacy areas.json; read-only")
	if err := flags.Parse(args); err != nil {
		return err
	}
	if *source == "" || flags.NArg() != 0 {
		return fmt.Errorf("use -source /path/to/areas.json; output is a document for explicit PATCH")
	}
	file, err := os.Open(*source)
	if err != nil {
		return err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, 2_000_001))
	if err != nil {
		return err
	}
	if len(data) > 2_000_000 {
		return fmt.Errorf("source exceeds 2 MB")
	}
	doc, err := componentareas.ConvertLegacyDocument(data)
	if err != nil {
		return err
	}
	encoder := json.NewEncoder(out)
	encoder.SetIndent("", "  ")
	return encoder.Encode(doc)
}

func main() {
	if err := run(os.Args[1:], os.Stdout); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
