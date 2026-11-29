package figmatransfer

import (
	"bytes"
	"context"
	"crypto/rand"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

//go:embed preview/worker.mjs
var previewWorker string

// PreviewRequest contains data for a render stand, never JavaScript/configuration.
type PreviewRequest struct {
	NodeID      string         `json:"nodeId"`
	ExportName  string         `json:"exportName"`
	Props       map[string]any `json:"props"`
	ImageNodeID string         `json:"imageNodeId,omitempty"`
}

// Preview is an authenticated, self-contained document for an opaque sandbox iframe.
type Preview struct {
	PreviewID    string   `json:"previewId"`
	HTML         string   `json:"html"`
	Dependencies []string `json:"dependencies"`
	Diagnostics  []string `json:"diagnostics"`
}
type previewInput struct {
	FrontendDir string         `json:"frontendDir"`
	SourceRoot  string         `json:"sourceRoot"`
	Files       []string       `json:"files"`
	Entry       string         `json:"entry"`
	ExportName  string         `json:"exportName"`
	Props       map[string]any `json:"props"`
	ImagePath   string         `json:"imagePath,omitempty"`
	PreviewID   string         `json:"previewId"`
}
type previewBuild struct {
	JS           string   `json:"js"`
	CSS          string   `json:"css"`
	Dependencies []string `json:"dependencies"`
	Diagnostics  []string `json:"diagnostics"`
	Error        string   `json:"error"`
}

// The renderer boundary lets tests verify HTTP without executing a model or Node.
type previewRenderer interface {
	Build(context.Context, previewInput) (previewBuild, error)
}
type nodePreviewRenderer struct{}
type limitedOutput struct {
	bytes.Buffer
	limit int
}

func (w *limitedOutput) Write(data []byte) (int, error) {
	if w.Len()+len(data) > w.limit {
		return 0, fmt.Errorf("preview output limit")
	}
	return w.Buffer.Write(data)
}
func (nodePreviewRenderer) Build(ctx context.Context, input previewInput) (previewBuild, error) {
	body, err := json.Marshal(input)
	if err != nil {
		return previewBuild{}, err
	}
	cmd := exec.CommandContext(ctx, "node", "--max-old-space-size=128", "--input-type=module", "-e", previewWorker, "--", "--worker")
	cmd.Dir = input.FrontendDir
	// No JWT, service token, NODE_OPTIONS or archive environment reaches the worker.
	cmd.Env = []string{"PATH=" + os.Getenv("PATH"), "NODE_ENV=production"}
	cmd.Stdin = bytes.NewReader(body)
	output := &limitedOutput{limit: 12 << 20}
	stderr := &limitedOutput{limit: 16 << 10}
	cmd.Stdout = output
	cmd.Stderr = stderr
	cmd.WaitDelay = time.Second
	isolatePreviewProcess(cmd)
	err = cmd.Run()
	if ctx.Err() != nil {
		return previewBuild{}, ctx.Err()
	}
	var result previewBuild
	if json.Unmarshal(output.Bytes(), &result) != nil {
		return previewBuild{}, &importError{"preview_unavailable", "Сборщик preview недоступен. Проверьте Node.js и зависимости frontend", 503}
	}
	if result.Error != "" {
		return result, &importError{"unsupported_preview", safePreviewMessage(result.Error, input), 422}
	}
	if err != nil || result.JS == "" {
		return previewBuild{}, &importError{"preview_failed", "Сборщик preview завершился без результата", 502}
	}
	return result, nil
}
func safePreviewMessage(message string, input previewInput) string {
	message = strings.ReplaceAll(message, input.SourceRoot, "[import]")
	message = strings.ReplaceAll(message, input.FrontendDir, "[app]")
	return message
}

var exportPattern = regexp.MustCompile(`^[A-Za-z_$][A-Za-z0-9_$]{0,100}$`)
var closeScript = regexp.MustCompile(`(?i)</script`)
var closeStyle = regexp.MustCompile(`(?i)</style`)

func previewHTML(id string, build previewBuild) string {
	nonce := rand.Text()
	csp := "default-src 'none'; script-src 'nonce-" + nonce + "'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; frame-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'"
	// A bootstrap catches errors during imported module initialization, before React mounts.
	idJSON, _ := json.Marshal(id)
	bootstrap := `const report=message=>{let box=document.getElementById('preview-error');box.textContent=message;parent.postMessage({type:'figma-preview',previewId:` + string(idJSON) + `,state:'error',message},'*')};addEventListener('error',event=>report(String(event.message).slice(0,2000)));addEventListener('unhandledrejection',event=>report(String(event.reason?.message||event.reason).slice(0,2000)));document.addEventListener('click',event=>{if(event.target.closest?.('a'))event.preventDefault()},true);`
	return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="` + csp + `"><meta name="referrer" content="no-referrer"><style>html{color-scheme:dark}body{margin:0;padding:20px;background:#08080a;color:#f5f2f0;font:16px system-ui;--font-Rubik:system-ui}*{box-sizing:border-box}#preview-root{display:grid;min-height:360px}#preview-root>div{min-height:360px}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><style>` + closeStyle.ReplaceAllString(build.CSS, `<\/style`) + `</style></head><body><pre id="preview-error" role="alert"></pre><div id="preview-root"></div><script nonce="` + nonce + `">` + bootstrap + `</script><script nonce="` + nonce + `">` + closeScript.ReplaceAllString(build.JS, `<\/script`) + `</script></body></html>`
}

// CreatePreview builds an isolated render stand without modifying the import or frontend.
func (s *Service) CreatePreview(ctx context.Context, importID string, request PreviewRequest) (*Preview, error) {
	if !s.preview.TryLock() {
		return nil, &importError{"preview_busy", "Другое preview ещё собирается. Повторите позже", 429}
	}
	defer s.preview.Unlock()
	if request.ExportName == "" {
		request.ExportName = "default"
	}
	if !exportPattern.MatchString(request.ExportName) {
		return nil, invalid("Укажите имя экспорта компонента")
	}
	catalog, err := s.ReadImport(importID)
	if err != nil {
		return nil, err
	}
	input := previewInput{FrontendDir: s.frontendDir, SourceRoot: filepath.Join(s.dataDir, "imports", importID, "source"), ExportName: request.ExportName, Props: request.Props, PreviewID: "p_" + rand.Text()}
	for _, node := range catalog.Nodes {
		if node.Kind != "file" {
			continue
		}
		if _, err := cleanImportPath(node.Path); err != nil {
			return nil, err
		}
		input.Files = append(input.Files, node.Path)
		if node.ID == request.NodeID && node.ComponentCandidate {
			input.Entry = node.Path
		}
		if request.ImageNodeID != "" && node.ID == request.ImageNodeID {
			input.ImagePath = node.Path
		}
	}
	if input.Entry == "" {
		return nil, &importError{"invalid_preview_target", "Выберите TSX/JSX-компонент", 400}
	}
	if request.ImageNodeID != "" && input.ImagePath == "" {
		return nil, invalid("Изображение не найдено в импорте")
	}
	buildCtx, cancel := context.WithTimeout(ctx, 7*time.Second)
	defer cancel()
	build, err := s.renderer.Build(buildCtx, input)
	if err != nil {
		if errors.Is(err, context.DeadlineExceeded) {
			return nil, &importError{"preview_timeout", "Сборка preview превысила 7 секунд", 504}
		}
		return nil, err
	}
	if build.Dependencies == nil {
		build.Dependencies = []string{}
	}
	if build.Diagnostics == nil {
		build.Diagnostics = []string{}
	}
	return &Preview{PreviewID: input.PreviewID, HTML: previewHTML(input.PreviewID, build), Dependencies: build.Dependencies, Diagnostics: build.Diagnostics}, nil
}
func (h *Handler) createPreview(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 16<<10)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	var request PreviewRequest
	if err := decoder.Decode(&request); err != nil {
		h.problem(w, invalid("Ожидался JSON с nodeId, exportName и объектом props (до 16 KiB)"))
		return
	}
	if decoder.Decode(&struct{}{}) != io.EOF {
		h.problem(w, invalid("Ожидался один JSON-объект"))
		return
	}
	preview, err := h.service.CreatePreview(r.Context(), r.PathValue("importId"), request)
	if err != nil {
		h.problem(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, preview)
}
