package figmatransfer

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type fakePreviewRenderer struct {
	input previewInput
	err   error
}

func (f *fakePreviewRenderer) Build(ctx context.Context, input previewInput) (previewBuild, error) {
	f.input = input
	return previewBuild{JS: `console.log("</script><script>unexpected()</script>")`, CSS: `.card{color:red}`, Dependencies: []string{input.Entry}}, f.err
}
func TestPreviewHTTPValidatesSelectionAndKeepsCredentialsOutOfHTML(t *testing.T) {
	service := testService(t)
	fake := &fakePreviewRenderer{}
	service.renderer = fake
	handler, _ := NewHandler(service, testToken)
	imported := upload(t, handler, map[string][]byte{"file:src/Card.tsx": []byte("export default ()=>null"), "file:src/plain.ts": []byte("export const x=1")})
	var catalog Import
	_ = json.Unmarshal(imported.Body.Bytes(), &catalog)
	url := "/v1/imports/" + catalog.ImportID + "/previews"
	send := func(body, token string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, url, strings.NewReader(body))
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, req)
		return response
	}
	body := `{"nodeId":"` + nodeID("src/Card.tsx") + `","exportName":"default","props":{"label":"Example"}}`
	if result := send(body, ""); result.Code != 401 {
		t.Fatalf("unauthorized: %d", result.Code)
	}
	result := send(body, testToken)
	if result.Code != 201 {
		t.Fatalf("preview: %d %s", result.Code, result.Body.String())
	}
	var preview Preview
	_ = json.Unmarshal(result.Body.Bytes(), &preview)
	if strings.Contains(preview.HTML, testToken) || strings.Contains(preview.HTML, service.dataDir) || strings.Contains(preview.HTML, "</script><script>unexpected") {
		t.Fatal("preview leaked credentials, paths or unescaped HTML")
	}
	for _, directive := range []string{"default-src 'none'", "connect-src 'none'", "form-action 'none'", "script-src 'nonce-"} {
		if !strings.Contains(preview.HTML, directive) {
			t.Fatalf("missing CSP %s", directive)
		}
	}
	if fake.input.Entry != "src/Card.tsx" || fake.input.Props["label"] != "Example" {
		t.Fatalf("wrong render input: %+v", fake.input)
	}
	for _, invalidBody := range []string{`{}`, `{"nodeId":"../escape"}`, `{"nodeId":"` + nodeID("src/plain.ts") + `"}`, `{"nodeId":"` + nodeID("src/Card.tsx") + `","exportName":"bad-name"}`, body + `{}`, `{"nodeId":"x","props":[]}`} {
		if res := send(invalidBody, testToken); res.Code != 400 {
			t.Fatalf("invalid request: %d %s", res.Code, res.Body.String())
		}
	}
	fake.err = context.DeadlineExceeded
	if res := send(body, testToken); res.Code != 504 {
		t.Fatalf("timeout: %d", res.Code)
	}
}
