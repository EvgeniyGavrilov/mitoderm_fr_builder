package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"mitoderm.local/service/internal/auth"
)

// TestLinkAreasBrowserBridge is launched only by the frontend integration test,
// with a temporary workspace and test credentials. It uses the real route gates.
func TestLinkAreasBrowserBridge(t *testing.T) {
	root := os.Getenv("MITODERM_LINK_AREAS_TEST_ROOT")
	if root == "" {
		t.Skip("integration helper")
	}
	users, err := auth.NewMemoryUsers("test-editor", "test-password-123")
	if err != nil {
		t.Fatal(err)
	}
	service, err := auth.New(users)
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	service.Register(mux)
	registerComponentAreas(mux, root, service)
	server := httptest.NewServer(mux)
	defer server.Close()
	fmt.Println("LINK_AREAS_TEST_URL=" + server.URL)
	var buffer [1]byte
	_, _ = os.Stdin.Read(buffer[:])
}
