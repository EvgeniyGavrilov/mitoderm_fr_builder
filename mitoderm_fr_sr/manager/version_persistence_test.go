package main

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestVersionConfirmationWritesFileBeforeAcknowledgment(t *testing.T) {
	path := filepath.Join(t.TempDir(), "component-versions.json")
	if err := os.WriteFile(path, []byte(`{"Footer":"v1","Other":"v3"}`), 0600); err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	updateComponentVersion(w, httptest.NewRequest("PATCH", "/api/component-version", strings.NewReader(`{"component":"Footer","version":"v2"}`)), path)
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var versions map[string]string
	if err = json.Unmarshal(data, &versions); err != nil {
		t.Fatal(err)
	}
	if versions["Footer"] != "v2" || versions["Other"] != "v3" {
		t.Fatal(versions)
	}
	var acknowledgment UpdateVersionRequest
	if err = json.Unmarshal(w.Body.Bytes(), &acknowledgment); err != nil || acknowledgment.Component != "Footer" || acknowledgment.Version != "v2" {
		t.Fatal(acknowledgment, err)
	}
}
