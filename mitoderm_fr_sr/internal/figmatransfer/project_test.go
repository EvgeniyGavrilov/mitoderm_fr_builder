package figmatransfer

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"sync"
	"testing"
)

func projectPOST(handler http.Handler, body, token string) *httptest.ResponseRecorder {
	req := httptest.NewRequest("POST", "/v1/projects", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	res := httptest.NewRecorder()
	handler.ServeHTTP(res, req)
	return res
}

func projectBody(t *testing.T, value any) string {
	t.Helper()
	data, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}

func expectProjectError(t *testing.T, response *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	var body ErrorResponse
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil || response.Code != status || body.Error.Code != code {
		t.Fatalf("want %d/%s, got %d %s (%v)", status, code, response.Code, response.Body.String(), err)
	}
}

func TestProjectRegistrationPersistsExplicitSourceAndRetry(t *testing.T) {
	s := testService(t)
	h, _ := NewHandler(s, testToken)
	uploaded := upload(t, h, map[string][]byte{"file:src/Card.tsx": []byte("export const Card = () => null")})
	if uploaded.Code != 201 {
		t.Fatal(uploaded.Body.String())
	}
	var source Import
	if err := json.Unmarshal(uploaded.Body.Bytes(), &source); err != nil {
		t.Fatal(err)
	}
	importPath := filepath.Join(s.dataDir, "imports", source.ImportID, "import.json")
	before, err := os.ReadFile(importPath)
	if err != nil {
		t.Fatal(err)
	}
	input := RegisterProjectRequest{Name: "Design reference", URL: "http://LOCALHOST:03000/products?lang=ru#details", ImportID: source.ImportID, ClientOperationID: "register-123"}
	res := projectPOST(h, projectBody(t, input), testToken)
	if res.Code != 201 {
		t.Fatalf("register: %d %s", res.Code, res.Body.String())
	}
	var project SourceProject
	if err := json.Unmarshal(res.Body.Bytes(), &project); err != nil {
		t.Fatal(err)
	}
	if !projectIDPattern.MatchString(project.ProjectID) || !revisionPattern.MatchString(project.Revision) ||
		project.Origin != "http://localhost:3000" || project.URL != "http://localhost:3000/products?lang=ru#details" ||
		project.SourceRevision != source.Revision || project.ImportID != source.ImportID || project.RuntimeMode != "external" {
		t.Fatalf("registration = %+v", project)
	}
	if res.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("missing no-store")
	}
	restarted, err := NewService(s.dataDir, s.frontendDir)
	if err != nil {
		t.Fatal(err)
	}
	restoredHandler, _ := NewHandler(restarted, testToken)
	read := request(restoredHandler, "/v1/projects/"+project.ProjectID, testToken)
	if read.Code != 200 || read.Body.String() != res.Body.String() {
		t.Fatalf("read after restart: %d %s", read.Code, read.Body.String())
	}
	input.URL = project.URL // A retry may use the normalized URL.
	retry := projectPOST(restoredHandler, projectBody(t, input), testToken)
	if retry.Code != 200 || retry.Body.String() != res.Body.String() {
		t.Fatalf("retry: %d %s", retry.Code, retry.Body.String())
	}
	duplicateUpload := upload(t, restoredHandler, map[string][]byte{"file:src/Card.tsx": []byte("export const Card = () => null")})
	if duplicateUpload.Code != 201 {
		t.Fatal(duplicateUpload.Body.String())
	}
	var duplicate Import
	if err := json.Unmarshal(duplicateUpload.Body.Bytes(), &duplicate); err != nil {
		t.Fatal(err)
	}
	if duplicate.ImportID == source.ImportID || duplicate.Revision != source.Revision {
		t.Fatalf("duplicate import = %+v", duplicate)
	}
	input.ImportID = duplicate.ImportID
	input.ClientOperationID = "same-source-new-import"
	sameSource := projectPOST(restoredHandler, projectBody(t, input), testToken)
	if sameSource.Code != 200 || sameSource.Body.String() != res.Body.String() {
		t.Fatalf("same source revision: %d %s", sameSource.Code, sameSource.Body.String())
	}
	input.ImportID = source.ImportID
	input.ClientOperationID = "register-123"
	input.URL = "http://localhost:3001/"
	expectProjectError(t, projectPOST(restoredHandler, projectBody(t, input), testToken), 409, "project_operation_conflict")
	input.URL = "http://localhost:3000/other"
	input.ImportID = ""
	input.ClientOperationID = "another-operation"
	expectProjectError(t, projectPOST(restoredHandler, projectBody(t, input), testToken), 409, "project_origin_conflict")
	projects, err := restarted.ListProjects()
	if err != nil || len(projects) != 1 || !reflect.DeepEqual(projects[0], project) {
		t.Fatalf("list: %+v %v", projects, err)
	}
	after, _ := os.ReadFile(importPath)
	if !bytes.Equal(before, after) {
		t.Fatal("registration changed import catalog")
	}
	data, err := restarted.ReadSource(source.ImportID, nodeID("src/Card.tsx"))
	if err != nil || data.Content != "export const Card = () => null" {
		t.Fatal("registration changed source")
	}
	info, err := os.Stat(filepath.Join(s.dataDir, "projects.json"))
	if err != nil || info.Mode().Perm() != 0600 {
		t.Fatalf("registry mode: %v %v", info, err)
	}
	frontendFiles, err := os.ReadDir(s.frontendDir)
	if err != nil || len(frontendFiles) != 0 {
		t.Fatal("registration wrote to frontend")
	}
}

func TestProjectURLValidationAndCanonicalOrigins(t *testing.T) {
	valid := map[string]string{
		"http://LOCALHOST:080/path?q=1#state": "http://localhost",
		"https://localhost:00443":             "https://localhost",
		"http://127.0.0.1:003000/a":           "http://127.0.0.1:3000",
		"http://127.0.0.2:3000":               "http://127.0.0.2:3000",
		"http://[0:0:0:0:0:0:0:1]:3000/":      "http://[::1]:3000",
		"https://[::1]/":                      "https://[::1]",
	}
	for raw, expected := range valid {
		page, origin, err := normalizeProjectURL(raw)
		if err != nil || origin != expected {
			t.Errorf("%q: %q %q %v", raw, page, origin, err)
		}
		page2, origin2, err := normalizeProjectURL(page)
		if err != nil || page2 != page || origin2 != origin {
			t.Errorf("unstable normalization: %q", raw)
		}
	}
	for _, raw := range []string{"", "/local", "//localhost", "javascript:alert(1)", "file:///tmp/test", "ftp://localhost", "http://user:secret@localhost", "http://localhost.example", "http://localhost.", "http://0.0.0.0", "http://192.168.1.2", "http://example.com", "http://2130706433", "http://127.1", "http://127.0.0.1.evil", "http://[::]", "http://[::1%25zone]", "http://localhost:", "http://localhost:0", "http://localhost:65536", "http://localhost:abc", "http://localhost\\@example.com", "http://localhost/\nfoo", "http://localhost/" + strings.Repeat("x", 2048)} {
		if _, _, err := normalizeProjectURL(raw); err == nil {
			t.Errorf("accepted %q", raw)
		}
	}
}

func TestProjectHTTPValidationAuthorizationAndURLOnly(t *testing.T) {
	s := testService(t)
	h, _ := NewHandler(s, testToken)
	valid := `{"url":"http://localhost:5175/demo","clientOperationId":"url-only-123"}`
	expectProjectError(t, projectPOST(h, valid, ""), 401, "unauthorized")
	expectProjectError(t, request(h, "/v1/projects", ""), 401, "unauthorized")
	expectProjectError(t, request(h, "/v1/projects/p_aaaaaaaaaaaaaaaaaaaaaaaaaa", ""), 401, "unauthorized")
	empty := request(h, "/v1/projects", testToken)
	if empty.Code != 200 || strings.TrimSpace(empty.Body.String()) != `{"projects":[]}` {
		t.Fatal(empty.Body.String())
	}
	for _, input := range []string{"", "[]", valid + ` {}`, strings.TrimSuffix(valid, "}") + `,"sourceRevision":"spoofed"}`, `{"url":"http://localhost","importId":"../private","clientOperationId":"valid-key"}`, `{"url":"http://localhost","name":"\u0000","clientOperationId":"valid-key"}`} {
		expectProjectError(t, projectPOST(h, input, testToken), 400, "invalid_project")
	}
	for _, input := range []string{"null", "{}"} {
		expectProjectError(t, projectPOST(h, input, testToken), 400, "invalid_project_url")
	}
	expectProjectError(t, projectPOST(h, `{"url":"https://example.com","clientOperationId":"valid-key"}`, testToken), 400, "invalid_project_url")
	expectProjectError(t, projectPOST(h, `{"url":"http://localhost","clientOperationId":"valid-key","importId":"i_aaaaaaaaaaaaaaaaaaaaaaaaaa"}`, testToken), 404, "project_source_not_found")
	for _, body := range []string{`{"name":"` + strings.Repeat("x", 17<<10) + `"}`, valid + strings.Repeat(" ", 17<<10)} {
		expectProjectError(t, projectPOST(h, body, testToken), 413, "project_limit")
	}
	res := projectPOST(h, valid, testToken)
	if res.Code != 201 {
		t.Fatalf("URL-only: %d %s", res.Code, res.Body.String())
	}
	var project SourceProject
	if err := json.Unmarshal(res.Body.Bytes(), &project); err != nil {
		t.Fatal(err)
	}
	if project.SourceRevision != "" || project.ImportID != "" {
		t.Fatal("URL inferred a source revision")
	}
	list := request(h, "/v1/projects", testToken)
	if list.Code != 200 || !strings.Contains(list.Body.String(), project.ProjectID) || strings.Contains(list.Body.String(), "url-only-123") {
		t.Fatal(list.Body.String())
	}
	expectProjectError(t, request(h, "/v1/projects/p_aaaaaaaaaaaaaaaaaaaaaaaaaa", testToken), 404, "project_not_found")
	// A port or localhost alias does not establish identity with another registered origin.
	for i, raw := range []string{"http://127.0.0.1:5175/demo", "http://localhost:5176/demo"} {
		p, created, err := s.RegisterProject(context.Background(), RegisterProjectRequest{URL: raw, ClientOperationID: fmt.Sprintf("other-origin-%d", i)})
		if err != nil || !created || p.ImportID != "" {
			t.Fatalf("distinct origin: %+v %v", p, err)
		}
	}
}

func TestProjectConcurrentRetriesAndOriginConflicts(t *testing.T) {
	for _, sameKey := range []bool{true, false} {
		t.Run(fmt.Sprint(sameKey), func(t *testing.T) {
			s := testService(t)
			var wg sync.WaitGroup
			results := make(chan int, 16)
			for i := 0; i < 16; i++ {
				wg.Add(1)
				go func(i int) {
					defer wg.Done()
					key := "concurrent-123"
					if !sameKey {
						key = fmt.Sprintf("concurrent-%d", i)
					}
					h, _ := NewHandler(s, testToken)
					body, _ := json.Marshal(RegisterProjectRequest{URL: "http://localhost:3000/", ClientOperationID: key})
					results <- projectPOST(h, string(body), testToken).Code
				}(i)
			}
			wg.Wait()
			close(results)
			created := 0
			for status := range results {
				if status == 201 {
					created++
				} else if status != 200 {
					t.Errorf("unexpected status %d", status)
				}
			}
			projects, err := s.ListProjects()
			if err != nil || created != 1 || len(projects) != 1 {
				t.Fatalf("creates=%d projects=%d err=%v", created, len(projects), err)
			}
		})
	}
}

func TestProjectCancelledAndCorruptStorageDoNotOverwrite(t *testing.T) {
	s := testService(t)
	input := RegisterProjectRequest{URL: "http://localhost:3000", ClientOperationID: "cancel-123"}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, _, err := s.RegisterProject(ctx, input); err != context.Canceled {
		t.Fatalf("cancel: %v", err)
	}
	path := filepath.Join(s.dataDir, "projects.json")
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatal("cancelled registration persisted")
	}
	project, _, err := s.RegisterProject(context.Background(), input)
	if err != nil {
		t.Fatal(err)
	}
	good, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var duplicate projectRegistry
	if err := json.Unmarshal(good, &duplicate); err != nil {
		t.Fatal(err)
	}
	duplicate.Entries = append(duplicate.Entries, duplicate.Entries[0])
	for _, corrupt := range []string{`{"schemaVersion":`, `{"schemaVersion":1,"entries":null}`, string(good) + `{}`, strings.Replace(string(good), `"schemaVersion":1`, `"schemaVersion":2`, 1), strings.Replace(string(good), `"runtimeMode":"external"`, `"runtimeMode":"owned"`, 1), projectBody(t, duplicate), strings.Repeat("x", maxProjectRegistryBytes+1)} {
		if err := os.WriteFile(path, []byte(corrupt), 0600); err != nil {
			t.Fatal(err)
		}
		h, _ := NewHandler(s, testToken)
		expectProjectError(t, request(h, "/v1/projects", testToken), 500, "project_store_failed")
		expectProjectError(t, projectPOST(h, projectBody(t, input), testToken), 500, "project_store_failed")
		after, _ := os.ReadFile(path)
		if string(after) != corrupt {
			t.Fatal("corrupt registry was overwritten")
		}
	}
	if err := os.WriteFile(path, good, 0600); err != nil {
		t.Fatal(err)
	}
	// An interrupted write never replaces the last committed registry.
	if err := os.WriteFile(filepath.Join(s.dataDir, ".projects-interrupted.tmp"), []byte("partial"), 0600); err != nil {
		t.Fatal(err)
	}
	restarted, err := NewService(s.dataDir, s.frontendDir)
	if err != nil {
		t.Fatal(err)
	}
	restored, err := restarted.ReadProject(project.ProjectID)
	if err != nil || !reflect.DeepEqual(restored, project) {
		t.Fatalf("partial write recovery: %+v %v", restored, err)
	}
}

func TestProjectRegistryRejectsSymlinkEscape(t *testing.T) {
	s := testService(t)
	outside := filepath.Join(t.TempDir(), "private.json")
	if err := os.WriteFile(outside, []byte("PRIVATE_CONTENT"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, filepath.Join(s.dataDir, "projects.json")); err != nil {
		t.Fatal(err)
	}
	h, _ := NewHandler(s, testToken)
	res := request(h, "/v1/projects", testToken)
	expectProjectError(t, res, 500, "project_store_failed")
	if strings.Contains(res.Body.String(), "PRIVATE_CONTENT") || strings.Contains(res.Body.String(), outside) {
		t.Fatal("private data exposed")
	}
	expectProjectError(t, projectPOST(h, `{"url":"http://localhost","clientOperationId":"valid-key"}`, testToken), 500, "project_store_failed")
	data, _ := os.ReadFile(outside)
	if string(data) != "PRIVATE_CONTENT" {
		t.Fatal("outside file changed")
	}
}
