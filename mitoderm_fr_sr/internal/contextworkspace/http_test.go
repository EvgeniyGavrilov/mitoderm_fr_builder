package contextworkspace

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const testServiceToken = "012345678901234567890123"

func testHandler(t *testing.T) (*Handler, string) {
	t.Helper()
	root, catalog := testCatalog(t)
	handler, err := NewHandler(catalog, testServiceToken)
	if err != nil {
		t.Fatal(err)
	}
	return handler, root
}

func serviceRequest(handler http.Handler, method, target, token string) *httptest.ResponseRecorder {
	request := httptest.NewRequest(method, target, nil)
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	return response
}

func TestHTTPRequiresInternalTokenAndExposesReadOnlyAPI(t *testing.T) {
	handler, root := testHandler(t)
	if response := serviceRequest(handler, "GET", "/healthz", ""); response.Code != 200 {
		t.Fatalf("health: %d %s", response.Code, response.Body.String())
	}
	for _, target := range []string{"/v1/tree", "/v1/documents/unknown"} {
		if response := serviceRequest(handler, "GET", target, ""); response.Code != http.StatusUnauthorized {
			t.Fatalf("unauthenticated %s: %d", target, response.Code)
		}
		if response := serviceRequest(handler, "GET", target, "wrong-token-wrong-token"); response.Code != http.StatusUnauthorized {
			t.Fatalf("wrong token %s: %d", target, response.Code)
		}
	}
	response := serviceRequest(handler, "GET", "/v1/tree?kind=component&id=SceneNavMenu&version=v1&sourceFile=src%2Fapp%2Fpages%2Fvideo-scene-test%2Fv1%2Fcomponents-list.json&blockKey=SceneNavMenu", testServiceToken)
	if response.Code != 200 || response.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("tree: %d %s", response.Code, response.Body.String())
	}
	var tree TreeResponse
	if err := json.Unmarshal(response.Body.Bytes(), &tree); err != nil || tree.SelectedNodeID == "" {
		t.Fatalf("tree response: %s, %v", response.Body.String(), err)
	}
	file := filepath.Join(root, "mitoderm_fr/src/app/components/SceneNavMenu/GUIDELINE.md")
	before, err := os.ReadFile(file)
	if err != nil {
		t.Fatal(err)
	}
	for _, method := range []string{"PUT", "POST", "DELETE"} {
		if response = serviceRequest(handler, method, "/v1/documents/unknown", testServiceToken); response.Code != http.StatusMethodNotAllowed {
			t.Fatalf("%s: %d %s", method, response.Code, response.Body.String())
		}
	}
	after, err := os.ReadFile(file)
	if err != nil || string(before) != string(after) {
		t.Fatalf("read-only request changed a file: %v", err)
	}
}

func TestHTTPReturnsStructuredErrorsAndDocument(t *testing.T) {
	handler, _ := testHandler(t)
	response := serviceRequest(handler, "GET", "/v1/tree?kind=component&id=..&version=v1", testServiceToken)
	if response.Code != 400 || !strings.Contains(response.Header().Get("Content-Type"), "application/json") {
		t.Fatalf("invalid response: %d %s", response.Code, response.Body.String())
	}
	var problem ErrorResponse
	if err := json.Unmarshal(response.Body.Bytes(), &problem); err != nil || problem.Error.Code != "invalid_request" {
		t.Fatalf("error response: %+v, %v", problem, err)
	}
	treeResponse := serviceRequest(handler, "GET", "/v1/tree", testServiceToken)
	var tree TreeResponse
	if err := json.Unmarshal(treeResponse.Body.Bytes(), &tree); err != nil {
		t.Fatal(err)
	}
	var documentID string
	for _, node := range tree.Nodes {
		if node.Path == "mitoderm_fr/src/app/components/SceneNavMenu/GUIDELINE.md" {
			documentID = node.DocumentID
		}
	}
	response = serviceRequest(handler, "GET", "/v1/documents/"+documentID, testServiceToken)
	if response.Code != 200 {
		t.Fatalf("document: %d %s", response.Code, response.Body.String())
	}
	var document Document
	if err := json.Unmarshal(response.Body.Bytes(), &document); err != nil || document.Content != "local component" {
		t.Fatalf("document response: %+v, %v", document, err)
	}
}
