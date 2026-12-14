// Add the public form function to the application prepared by make prepare-app.
package main

import (
	"bytes"
	_ "embed"
	"fmt"
	"os"
	"path"
	"path/filepath"
	"runtime"
	"strings"

	"mitoderm.local/service/internal/projectconfig"
)

//go:embed vercel.json
var vercelConfig []byte

func prepare(frontend, service string) error {
	config, err := projectconfig.Load(frontend)
	if err != nil {
		return err
	}
	target := filepath.Join(frontend, filepath.FromSlash(config.Paths.ClientRoot))
	root, err := os.OpenRoot(target)
	if err != nil {
		return err
	}
	defer root.Close()
	marker, err := root.ReadFile(".app-prepared")
	if err != nil || string(marker) != "mitoderm prepare-app.go\n" {
		return fmt.Errorf("run prepare-app before preparing Vercel")
	}
	files := map[string][]byte{
		"vercel.json":   vercelConfig,
		"go.mod":        []byte("module mitoderm.local/service\n\ngo 1.23.0\n"),
		".vercelignore": []byte(".env*\n.vercel\n.review-local\n.cloud-local\n.agent-context\nreview-cloud\nnode_modules\nbuild\ndist\ndist-review\nclient\n.git\n**/*_test.go\n**/*.test.ts\n**/*.test.tsx\nintegration\ntemplates\n"),
	}
	// Explicit allowlist: never package the editor, agent credentials, or gateway.
	for _, name := range []string{"api/mitocard.go", "internal/mitocard/handler.go", "internal/mitocard/smtp.go", "internal/mitocard/public.go"} {
		data, err := os.ReadFile(filepath.Join(service, filepath.FromSlash(name)))
		if err != nil {
			return err
		}
		// Vercel compiles api under its own handler module, outside this module's
		// internal boundary. Publish the shared package only in the deployment copy.
		targetName := strings.Replace(name, "internal/mitocard/", "mitocard/", 1)
		if name == "api/mitocard.go" {
			data = bytes.ReplaceAll(data, []byte(`"mitoderm.local/service/internal/mitocard"`), []byte(`"mitoderm.local/service/mitocard"`))
		}
		files[targetName] = data
	}
	for name, data := range files {
		if err := root.MkdirAll(path.Dir(name), 0755); err != nil {
			return err
		}
		if err := root.WriteFile(name, data, 0644); err != nil {
			return err
		}
	}
	fmt.Println("Prepared Vercel site and Go form function:", target)
	return nil
}

func main() {
	_, file, _, _ := runtime.Caller(0)
	service := filepath.Clean(filepath.Join(filepath.Dir(file), "../.."))
	frontend := filepath.Join(service, "../mitoderm_fr")
	if err := prepare(frontend, service); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
