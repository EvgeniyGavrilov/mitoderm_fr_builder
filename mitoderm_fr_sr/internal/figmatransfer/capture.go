package figmatransfer

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"image/png"
	"io"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

const (
	maxSnapshotHTMLBytes = 8 << 20
	maxSnapshotPNGBytes  = 20 << 20
	maxSnapshots         = 1000
)

//go:embed capture/capture-element.mjs
var captureCollectorSource string

//go:embed capture/worker.mjs
var captureWorkerSource string

// CaptureRequest selects one element in a freshly controlled browser page.
type CaptureRequest struct {
	ProjectID         string `json:"projectId"`
	Selector          string `json:"selector"`
	ClientOperationID string `json:"clientOperationId"`
}

// CaptureDiagnostic records an explicit loss or limitation of the snapshot.
type CaptureDiagnostic struct {
	Code     string `json:"code"`
	Message  string `json:"message"`
	Severity string `json:"severity"`
}

// CapturePage identifies the exact browser state that produced the snapshot.
type CapturePage struct {
	URL        string    `json:"url"`
	Selector   string    `json:"selector"`
	CapturedAt time.Time `json:"capturedAt"`
}

// CaptureViewport is fixed for one capture; it does not imply responsive preview.
type CaptureViewport struct {
	Width             int     `json:"width"`
	Height            int     `json:"height"`
	DeviceScaleFactor float64 `json:"deviceScaleFactor"`
}

// CaptureBounds uses CSS pixels in the source document.
type CaptureBounds struct {
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Width  float64 `json:"width"`
	Height float64 `json:"height"`
}

// CaptureStats describes the browser-side collection without trusting it as a server limit.
type CaptureStats struct {
	Nodes         int `json:"nodes"`
	Resources     int `json:"resources"`
	ResourceBytes int `json:"resourceBytes"`
}

// ElementSnapshot is an immutable visual source. HTML and the data URL are returned over authenticated JSON.
type ElementSnapshot struct {
	SchemaVersion  int                 `json:"schemaVersion"`
	SnapshotID     string              `json:"snapshotId"`
	Revision       string              `json:"revision"`
	ProjectID      string              `json:"projectId"`
	SourceRevision string              `json:"sourceRevision,omitempty"`
	Page           CapturePage         `json:"page"`
	Viewport       CaptureViewport     `json:"viewport"`
	Bounds         CaptureBounds       `json:"bounds"`
	HTML           string              `json:"html"`
	ReferencePNG   string              `json:"referencePng"`
	Diagnostics    []CaptureDiagnostic `json:"diagnostics"`
	Stats          CaptureStats        `json:"stats"`
}

type snapshotRecord struct {
	Snapshot    ElementSnapshot `json:"snapshot"`
	OperationID string          `json:"operationId"`
	RequestHash string          `json:"requestHash"`
}

type captureInput struct {
	URL        string `json:"url"`
	Origin     string `json:"origin"`
	Selector   string `json:"selector"`
	ProfileDir string `json:"profileDir"`
	ChromePath string `json:"chromePath,omitempty"`
	Width      int    `json:"width"`
	Height     int    `json:"height"`
}

type captureWorkerError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

type captureResult struct {
	Snapshot     ElementSnapshot    `json:"snapshot"`
	ReferencePNG string             `json:"referencePng"`
	Error        captureWorkerError `json:"error"`
}

type captureRenderer interface {
	Capture(context.Context, string, captureInput) (captureResult, error)
}

type nodeCaptureRenderer struct{}

func captureError(code, message string, status int) error {
	return &importError{code: code, message: message, status: status}
}

func (nodeCaptureRenderer) Capture(ctx context.Context, workDir string, input captureInput) (captureResult, error) {
	if err := os.WriteFile(filepath.Join(workDir, "capture-element.mjs"), []byte(captureCollectorSource), 0o600); err != nil {
		return captureResult{}, err
	}
	if err := os.WriteFile(filepath.Join(workDir, "worker.mjs"), []byte(captureWorkerSource), 0o600); err != nil {
		return captureResult{}, err
	}
	body, err := json.Marshal(input)
	if err != nil {
		return captureResult{}, err
	}
	cmd := exec.CommandContext(ctx, "node", "--max-old-space-size=256", "worker.mjs")
	cmd.Dir = workDir
	cmd.Env = []string{"PATH=" + os.Getenv("PATH"), "HOME=" + os.Getenv("HOME"), "TMPDIR=" + os.Getenv("TMPDIR"), "NODE_ENV=production"}
	cmd.Stdin = bytes.NewReader(body)
	output := &limitedOutput{limit: 48 << 20}
	stderr := &limitedOutput{limit: 16 << 10}
	cmd.Stdout = output
	cmd.Stderr = stderr
	cmd.WaitDelay = time.Second
	isolatePreviewProcess(cmd)
	err = cmd.Run()
	if ctx.Err() != nil {
		return captureResult{}, ctx.Err()
	}
	var result captureResult
	if json.Unmarshal(output.Bytes(), &result) != nil {
		return captureResult{}, captureError("capture_unavailable", "Browser capture недоступен. Проверьте Node.js и Chrome", 503)
	}
	if result.Error.Code != "" {
		return result, workerCaptureError(result.Error.Code)
	}
	if err != nil {
		return captureResult{}, captureError("capture_failed", "Browser capture завершился без результата", 502)
	}
	return result, nil
}

func workerCaptureError(code string) error {
	switch code {
	case "SELECTOR_INVALID":
		return captureError("selector_invalid", "Селектор имеет некорректный синтаксис", 400)
	case "SELECTOR_MISSING":
		return captureError("selector_missing", "Элемент с таким селектором не найден", 422)
	case "SELECTOR_AMBIGUOUS":
		return captureError("selector_ambiguous", "Селектору соответствует несколько элементов; уточните его", 422)
	case "ELEMENT_NOT_VISIBLE", "ROOT_UNSUPPORTED":
		return captureError("element_not_visible", "Выбранный элемент невидим или не поддерживается", 422)
	case "PAGE_TIMEOUT", "NAVIGATION_FAILED", "ORIGIN_MISMATCH":
		return captureError("source_navigation_failed", "Не удалось открыть страницу внутри зарегистрированного origin без redirects", 502)
	case "CAPTURE_TIMEOUT", "CDP_TIMEOUT":
		return captureError("capture_timeout", "Захват элемента превысил ограничение по времени", 504)
	case "DIMENSION_LIMIT", "NODE_LIMIT", "RESOURCE_COUNT_LIMIT", "RESOURCE_BYTES_LIMIT", "HTML_BYTES_LIMIT":
		return captureError("capture_limit", "Элемент превышает лимиты захвата: "+code, 413)
	default:
		return captureError("capture_worker_failed", "Browser capture не смог обработать страницу", 502)
	}
}

func snapshotRevision(snapshot ElementSnapshot, pngBytes []byte) string {
	snapshot.Revision = ""
	html := snapshot.HTML
	snapshot.HTML = ""
	snapshot.ReferencePNG = ""
	metadata, _ := json.Marshal(snapshot)
	hash := sha256.New()
	_, _ = hash.Write(metadata)
	_, _ = hash.Write([]byte{0})
	_, _ = hash.Write([]byte(html))
	_, _ = hash.Write([]byte{0})
	_, _ = hash.Write(pngBytes)
	return hex.EncodeToString(hash.Sum(nil))
}

func validateSnapshotHTML(html string) error {
	if html == "" || len(html) > maxSnapshotHTMLBytes || !utf8.ValidString(html) {
		return captureError("invalid_snapshot", "Browser capture вернул некорректный HTML", 502)
	}
	lower := strings.ToLower(html)
	if !strings.Contains(lower, "default-src 'none'") {
		return captureError("invalid_snapshot", "Snapshot не содержит запрещающую CSP", 502)
	}
	for _, fragment := range []string{"<script", "<iframe", "<object", "<embed", "javascript:", "src=\"http:", "src='http:", "src=\"https:", "src='https:", "url(http:", "url(https:"} {
		if strings.Contains(lower, fragment) {
			return captureError("invalid_snapshot", "Snapshot содержит активную или внешнюю разметку", 502)
		}
	}
	return nil
}

func decodeSnapshotPNG(encoded string) ([]byte, error) {
	if len(encoded) > base64.StdEncoding.EncodedLen(maxSnapshotPNGBytes) {
		return nil, captureError("capture_limit", "Контрольный PNG превышает 20 MiB", 413)
	}
	data, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil || len(data) == 0 || len(data) > maxSnapshotPNGBytes {
		return nil, captureError("invalid_snapshot", "Browser capture вернул некорректный PNG", 502)
	}
	config, err := png.DecodeConfig(bytes.NewReader(data))
	if err != nil || config.Width < 1 || config.Height < 1 || config.Width > 4096 || config.Height > 4096 {
		return nil, captureError("invalid_snapshot", "Browser capture вернул некорректные размеры PNG", 502)
	}
	return data, nil
}

// CaptureElement opens the registered page without inheriting editor credentials and stores an immutable result.
func (s *Service) CaptureElement(ctx context.Context, input CaptureRequest) (*ElementSnapshot, bool, error) {
	if !operationIDPattern.MatchString(input.ClientOperationID) || input.Selector == "" || len(input.Selector) > 512 || !utf8.ValidString(input.Selector) || strings.IndexFunc(input.Selector, unicode.IsControl) >= 0 {
		return nil, false, captureError("invalid_capture", "Укажите selector до 512 bytes и clientOperationId", 400)
	}
	project, err := s.ReadProject(input.ProjectID)
	if err != nil {
		return nil, false, err
	}
	if !s.capture.TryLock() {
		return nil, false, captureError("capture_busy", "Другой элемент ещё захватывается. Повторите позже", 429)
	}
	defer s.capture.Unlock()
	fingerprint := projectHash(struct {
		ProjectID string
		Revision  string
		Selector  string
	}{project.ProjectID, project.Revision, input.Selector})
	if snapshot, found, err := s.findSnapshotOperation(input.ClientOperationID, fingerprint); err != nil || found {
		return snapshot, false, err
	}
	workDir, err := os.MkdirTemp(s.dataDir, ".capture-")
	if err != nil {
		return nil, false, err
	}
	defer os.RemoveAll(workDir)
	captureCtx, cancel := context.WithTimeout(ctx, 75*time.Second)
	defer cancel()
	result, err := s.capturer.Capture(captureCtx, workDir, captureInput{
		URL: project.URL, Origin: project.Origin, Selector: input.Selector,
		ProfileDir: filepath.Join(workDir, "chrome"), ChromePath: os.Getenv("CHROME_BIN"), Width: 1200, Height: 900,
	})
	if err != nil {
		var problem *importError
		if errors.As(err, &problem) && problem.code == "source_navigation_failed" {
			return nil, false, captureError(problem.code, "Страница недоступна или перенаправляет на другой origin: "+project.URL+". Проверьте URL запущенной копии", problem.status)
		}
		return nil, false, err
	}
	snapshot := result.Snapshot
	if snapshot.Page.Selector != input.Selector || snapshot.Page.CapturedAt.IsZero() || snapshot.Viewport.Width != 1200 || snapshot.Viewport.Height != 900 ||
		snapshot.Bounds.Width <= 0 || snapshot.Bounds.Height <= 0 || snapshot.Bounds.Width > 4096 || snapshot.Bounds.Height > 4096 {
		return nil, false, captureError("invalid_snapshot", "Browser capture вернул несогласованные метаданные", 502)
	}
	pageURL, err := url.Parse(snapshot.Page.URL)
	if err != nil || !strings.EqualFold(pageURL.Scheme+"://"+pageURL.Host, project.Origin) {
		return nil, false, captureError("origin_mismatch", "Страница изменила origin во время захвата", 502)
	}
	if err := validateSnapshotHTML(snapshot.HTML); err != nil {
		return nil, false, err
	}
	pngBytes, err := decodeSnapshotPNG(result.ReferencePNG)
	if err != nil {
		return nil, false, err
	}
	snapshot.SchemaVersion = 1
	snapshot.SnapshotID = "s_" + strings.ToLower(rand.Text())
	snapshot.ProjectID = project.ProjectID
	snapshot.SourceRevision = project.SourceRevision
	snapshot.ReferencePNG = "data:image/png;base64," + result.ReferencePNG
	if snapshot.Diagnostics == nil {
		snapshot.Diagnostics = []CaptureDiagnostic{}
	}
	for _, diagnostic := range snapshot.Diagnostics {
		if diagnostic.Code == "" || (diagnostic.Severity != "warning" && diagnostic.Severity != "error") {
			return nil, false, captureError("invalid_snapshot", "Snapshot содержит некорректную диагностику", 502)
		}
	}
	snapshot.Revision = snapshotRevision(snapshot, pngBytes)
	if err := s.saveSnapshot(ctx, snapshotRecord{Snapshot: snapshot, OperationID: input.ClientOperationID, RequestHash: fingerprint}, pngBytes); err != nil {
		return nil, false, err
	}
	return &snapshot, true, nil
}

func (s *Service) snapshotsDir() string { return filepath.Join(s.dataDir, "snapshots") }

func writeSnapshotFile(root *os.Root, name string, data []byte) error {
	file, err := root.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	_, writeErr := file.Write(data)
	if writeErr == nil {
		writeErr = file.Sync()
	}
	closeErr := file.Close()
	if writeErr != nil {
		return writeErr
	}
	return closeErr
}

func (s *Service) saveSnapshot(ctx context.Context, record snapshotRecord, pngBytes []byte) error {
	entries, err := os.ReadDir(s.snapshotsDir())
	if err != nil {
		return err
	}
	if len(entries) >= maxSnapshots {
		return captureError("snapshot_limit", "Достигнут лимит сохранённых снимков", 413)
	}
	root, err := os.OpenRoot(s.snapshotsDir())
	if err != nil {
		return err
	}
	defer root.Close()
	stage := "." + record.Snapshot.SnapshotID + ".tmp"
	if err := root.Mkdir(stage, 0o700); err != nil {
		return err
	}
	defer os.RemoveAll(filepath.Join(s.snapshotsDir(), stage))
	if err := writeSnapshotFile(root, stage+"/snapshot.html", []byte(record.Snapshot.HTML)); err != nil {
		return err
	}
	if err := writeSnapshotFile(root, stage+"/reference.png", pngBytes); err != nil {
		return err
	}
	manifest := record
	manifest.Snapshot.HTML = ""
	manifest.Snapshot.ReferencePNG = ""
	data, err := json.Marshal(manifest)
	if err != nil {
		return err
	}
	if err := writeSnapshotFile(root, stage+"/manifest.json", data); err != nil {
		return err
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	return root.Rename(stage, record.Snapshot.SnapshotID)
}

func readSnapshotManifest(root *os.Root, id string) (*snapshotRecord, error) {
	file, err := root.Open(id + "/manifest.json")
	if err != nil {
		return nil, err
	}
	defer file.Close()
	decoder := json.NewDecoder(io.LimitReader(file, 1<<20))
	decoder.DisallowUnknownFields()
	var record snapshotRecord
	if err := decoder.Decode(&record); err != nil {
		return nil, err
	}
	if decoder.Decode(&struct{}{}) != io.EOF || record.Snapshot.SnapshotID != id || record.Snapshot.SchemaVersion != 1 ||
		!revisionPattern.MatchString(record.Snapshot.Revision) || !operationIDPattern.MatchString(record.OperationID) || !revisionPattern.MatchString(record.RequestHash) {
		return nil, fmt.Errorf("invalid snapshot manifest")
	}
	return &record, nil
}

func readSnapshotBytes(root *os.Root, name string, limit int) ([]byte, error) {
	file, err := root.Open(name)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, int64(limit)+1))
	if err != nil {
		return nil, err
	}
	if len(data) > limit {
		return nil, fmt.Errorf("snapshot file exceeds limit")
	}
	return data, nil
}

// ReadSnapshot restores the same HTML, reference image and metadata after a service restart.
func (s *Service) ReadSnapshot(id string) (*ElementSnapshot, error) {
	if !regexpSnapshotID(id) {
		return nil, captureError("snapshot_not_found", "Снимок не найден", 404)
	}
	root, err := os.OpenRoot(s.snapshotsDir())
	if err != nil {
		return nil, err
	}
	defer root.Close()
	record, err := readSnapshotManifest(root, id)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil, captureError("snapshot_not_found", "Снимок не найден", 404)
		}
		return nil, err
	}
	html, err := readSnapshotBytes(root, id+"/snapshot.html", maxSnapshotHTMLBytes)
	if err != nil {
		return nil, err
	}
	pngBytes, err := readSnapshotBytes(root, id+"/reference.png", maxSnapshotPNGBytes)
	if err != nil {
		return nil, err
	}
	snapshot := record.Snapshot
	snapshot.HTML = string(html)
	if snapshotRevision(snapshot, pngBytes) != snapshot.Revision {
		return nil, fmt.Errorf("snapshot revision mismatch")
	}
	if err := validateSnapshotHTML(snapshot.HTML); err != nil {
		return nil, err
	}
	if _, err := decodeSnapshotPNG(base64.StdEncoding.EncodeToString(pngBytes)); err != nil {
		return nil, err
	}
	snapshot.ReferencePNG = "data:image/png;base64," + base64.StdEncoding.EncodeToString(pngBytes)
	return &snapshot, nil
}

func regexpSnapshotID(id string) bool {
	if len(id) != 28 || !strings.HasPrefix(id, "s_") {
		return false
	}
	for _, char := range id[2:] {
		if !strings.ContainsRune("abcdefghijklmnopqrstuvwxyz234567", char) {
			return false
		}
	}
	return true
}

func (s *Service) findSnapshotOperation(operationID, fingerprint string) (*ElementSnapshot, bool, error) {
	entries, err := os.ReadDir(s.snapshotsDir())
	if errors.Is(err, os.ErrNotExist) {
		return nil, false, nil
	}
	if err != nil {
		return nil, false, err
	}
	root, err := os.OpenRoot(s.snapshotsDir())
	if err != nil {
		return nil, false, err
	}
	defer root.Close()
	for _, entry := range entries {
		if !entry.IsDir() || !regexpSnapshotID(entry.Name()) {
			continue
		}
		record, err := readSnapshotManifest(root, entry.Name())
		if err != nil {
			return nil, false, err
		}
		if record.OperationID == operationID {
			if record.RequestHash != fingerprint {
				return nil, false, captureError("capture_operation_conflict", "Этот clientOperationId уже использован для другого захвата", 409)
			}
			snapshot, err := s.ReadSnapshot(entry.Name())
			return snapshot, true, err
		}
	}
	return nil, false, nil
}
