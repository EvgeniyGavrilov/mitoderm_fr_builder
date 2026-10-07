package componentbuilder

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"mitoderm.local/service/internal/auth"
)

// TestRenameBrowserBridge запускается только интеграционным frontend-тестом.
// Это тестовый сервер: работает с временной папкой, не с файлами проекта.
func TestRenameBrowserBridge(t *testing.T) {
	root := os.Getenv("MITODERM_RENAME_TEST_ROOT")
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
	mux.Handle("/api/generated-components/rename", service.RequireEditor(http.HandlerFunc(NewHandler(root).RenameHTTP)))
	server := httptest.NewServer(mux)
	defer server.Close()
	fmt.Println("RENAME_TEST_URL=" + server.URL)
	// Закрытие stdin родительским тестом завершает сервер даже после ошибки проверки.
	var buffer [1]byte
	_, _ = os.Stdin.Read(buffer[:])
}
