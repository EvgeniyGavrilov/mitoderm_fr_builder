package main

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"mitoderm.local/service/internal/componentareas"
)

func TestConversionOnlyPrintsLayerWithoutChangingSource(t *testing.T) {
	dir := t.TempDir()
	source := filepath.Join(dir, "areas.json")
	data := []byte(`{"schemaVersion":1,"images":{"desktop":"a.webp","mobile":"b.webp"},"customImage":"private.webp","areas":[{"id":"buy","href":"/buy","image":"secret.webp","label":{"en":"Buy","ru":"","he":""},"desktop":[50,50,20,30],"mobile":[50,60,40,20]}]}`)
	if err := os.WriteFile(source, data, 0644); err != nil {
		t.Fatal(err)
	}
	var out bytes.Buffer
	if err := run([]string{"-source", source}, &out); err != nil {
		t.Fatal(err)
	}
	var layer componentareas.LayerDocument
	if err := json.Unmarshal(out.Bytes(), &layer); err != nil {
		t.Fatal(err)
	}
	if !layer.Enabled || len(layer.Areas) != 1 || layer.Areas[0].Name != "buy" {
		t.Fatal(layer)
	}
	if bytes.Contains(out.Bytes(), []byte("image")) || bytes.Contains(out.Bytes(), []byte(".webp")) {
		t.Fatal("component settings leaked", out.String())
	}
	unchanged, _ := os.ReadFile(source)
	files, _ := os.ReadDir(dir)
	if !bytes.Equal(unchanged, data) || len(files) != 1 {
		t.Fatal("conversion changed files")
	}
	if err := os.WriteFile(source, []byte(`{"areas":null}`), 0644); err != nil {
		t.Fatal(err)
	}
	out.Reset()
	if err := run([]string{"-source", source}, &out); err == nil || out.Len() != 0 {
		t.Fatal("invalid input produced a document")
	}
}
