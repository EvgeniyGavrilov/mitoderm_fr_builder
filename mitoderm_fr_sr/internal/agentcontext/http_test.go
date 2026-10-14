package agentcontext

import (
	"encoding/json"
	"mitoderm.local/service/internal/auth"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func fixture(t *testing.T) (string, *Handler) {
	t.Helper()
	root := t.TempDir()
	dir := filepath.Join(root, "src/app/components/Footer/v4")
	if err := os.MkdirAll(dir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(filepath.Dir(dir), "identity.json"), []byte(`{"id":"Footer"}`), 0644); err != nil {
		t.Fatal(err)
	}
	return root, NewHandler(root)
}
func send(h http.Handler, method, url, body string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest(method, url, strings.NewReader(body)))
	return w
}

const endpoint = "/api/components/agent-context?componentId=Footer&version=v4"

func TestSaveReadAndConflict(t *testing.T) {
	root, h := fixture(t)
	first := send(h, "GET", endpoint, "")
	if first.Code != 200 {
		t.Fatal(first.Code, first.Body.String())
	}
	var initial Response
	json.Unmarshal(first.Body.Bytes(), &initial)
	if initial.Context.ComponentPath != "Footer/v4" || len(initial.Context.Prompts) != 0 {
		t.Fatal(initial)
	}
	body, _ := json.Marshal(map[string]any{"expectedRevision": initial.Revision, "prompts": []string{"Сохрани RTL", "Используй EditableText"}})
	saved := send(h, "PUT", endpoint, string(body))
	if saved.Code != 200 {
		t.Fatal(saved.Code, saved.Body.String())
	}
	read := send(NewHandler(root), "GET", endpoint, "")
	var current Response
	json.Unmarshal(read.Body.Bytes(), &current)
	if len(current.Context.Prompts) != 2 || current.Revision == initial.Revision {
		t.Fatal(current)
	}
	disk, err := os.ReadFile(filepath.Join(root, "src/app/components/Footer/v4/agent-context.json"))
	if err != nil {
		t.Fatal(err)
	}
	var context Context
	if json.Unmarshal(disk, &context) != nil || context.Version != "v4" {
		t.Fatal(string(disk))
	}
	stale := send(h, "PUT", endpoint, string(body))
	if stale.Code != 409 {
		t.Fatal(stale.Code)
	}
	unchanged, _ := os.ReadFile(filepath.Join(root, "src/app/components/Footer/v4/agent-context.json"))
	if string(unchanged) != string(disk) {
		t.Fatal("stale write changed file")
	}
}
func TestValidation(t *testing.T) {
	_, h := fixture(t)
	for _, url := range []string{"/api/components/agent-context?componentId=..&version=v4", "/api/components/agent-context?componentId=Footer&version=../v4"} {
		if w := send(h, "GET", url, ""); w.Code != 400 {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	if w := send(h, "GET", strings.Replace(endpoint, "v4", "v8", 1), ""); w.Code != 404 {
		t.Fatal(w.Code)
	}
	first := send(h, "GET", endpoint, "")
	var response Response
	json.Unmarshal(first.Body.Bytes(), &response)
	for _, prompts := range [][]string{{""}, {"same", "same"}, {strings.Repeat("a", 2001)}} {
		body, _ := json.Marshal(map[string]any{"expectedRevision": response.Revision, "prompts": prompts})
		if w := send(h, "PUT", endpoint, string(body)); w.Code != 400 {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	if w := send(h, "PUT", endpoint, `{"prompts":[],"path":"/tmp/file"}`); w.Code != 400 {
		t.Fatal(w.Code)
	}
	if w := send(h, "PUT", endpoint, `{} {}`); w.Code != 400 {
		t.Fatal(w.Code)
	}
}
func TestSymlinkAndCorruptFile(t *testing.T) {
	root, h := fixture(t)
	dir := filepath.Join(root, "src/app/components/Footer/v4")
	outside := filepath.Join(t.TempDir(), "context.json")
	os.WriteFile(outside, []byte("secret"), 0600)
	if err := os.Symlink(outside, filepath.Join(dir, "agent-context.json")); err != nil {
		t.Fatal(err)
	}
	if w := send(h, "GET", endpoint, ""); w.Code == 200 {
		t.Fatal("symlink accepted")
	}
	os.Remove(filepath.Join(dir, "agent-context.json"))
	os.WriteFile(filepath.Join(dir, "agent-context.json"), []byte("invalid"), 0644)
	if w := send(h, "GET", endpoint, ""); w.Code != 500 {
		t.Fatal(w.Code)
	}
}
func TestRequiresJWT(t *testing.T) {
	_, h := fixture(t)
	users, err := auth.NewLocalUsers()
	if err != nil {
		t.Fatal(err)
	}
	service, err := auth.New(users)
	if err != nil {
		t.Fatal(err)
	}
	secured := service.RequireEditor(h)
	for _, method := range []string{"GET", "PUT"} {
		if w := send(secured, method, endpoint, ""); w.Code != 401 {
			t.Fatal(w.Code)
		}
	}
	mux := http.NewServeMux()
	service.Register(mux)
	login := send(mux, "POST", "/api/auth/login", `{"login":"editor","password":"editor-local-123"}`)
	var result struct {
		Token string `json:"token"`
	}
	json.Unmarshal(login.Body.Bytes(), &result)
	request := httptest.NewRequest("GET", endpoint, nil)
	request.Header.Set("Authorization", "Bearer "+result.Token)
	w := httptest.NewRecorder()
	secured.ServeHTTP(w, request)
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
}

func TestConcurrentSaves(t *testing.T) {
	_, h := fixture(t)
	var initial Response
	json.Unmarshal(send(h, "GET", endpoint, "").Body.Bytes(), &initial)
	body, _ := json.Marshal(map[string]any{"expectedRevision": initial.Revision, "prompts": []string{"New prompt"}})
	results := make(chan int, 2)
	for i := 0; i < 2; i++ {
		go func() { results <- send(h, "PUT", endpoint, string(body)).Code }()
	}
	codes := map[int]int{}
	codes[<-results]++
	codes[<-results]++
	if codes[200] != 1 || codes[409] != 1 {
		t.Fatal(codes)
	}
}
