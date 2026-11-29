package figmatransfer

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

type captureRendererFunc func(context.Context, string, captureInput) (captureResult, error)

func (f captureRendererFunc) Capture(ctx context.Context, dir string, input captureInput) (captureResult, error) {
	return f(ctx, dir, input)
}

func testPNG(t *testing.T) string {
	t.Helper()
	image := image.NewRGBA(image.Rect(0, 0, 2, 3))
	image.Set(0, 0, color.RGBA{R: 255, A: 255})
	var encoded bytes.Buffer
	if err := png.Encode(&encoded, image); err != nil {
		t.Fatal(err)
	}
	return base64.StdEncoding.EncodeToString(encoded.Bytes())
}

func capturePOST(handler http.Handler, body, token string) *httptest.ResponseRecorder {
	req := httptest.NewRequest("POST", "/v1/captures", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, req)
	return response
}

func fakeCaptureResult(selector string) captureResult {
	return captureResult{
		Snapshot: ElementSnapshot{
			Page:     CapturePage{URL: "http://localhost:3000/en", Selector: selector, CapturedAt: time.Date(2026, 11, 29, 12, 0, 0, 0, time.UTC)},
			Viewport: CaptureViewport{Width: 1200, Height: 900, DeviceScaleFactor: 1},
			Bounds:   CaptureBounds{X: 10, Y: 20, Width: 2, Height: 3},
			HTML:     `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>main{color:red}</style></head><body><main>Captured</main></body></html>`,
		},
	}
}

func TestCaptureStoresRestoresAndRetries(t *testing.T) {
	s := testService(t)
	project, _, err := s.RegisterProject(context.Background(), RegisterProjectRequest{URL: "http://localhost:3000/en", ClientOperationID: "project-capture"})
	if err != nil {
		t.Fatal(err)
	}
	var calls atomic.Int32
	s.capturer = captureRendererFunc(func(_ context.Context, _ string, input captureInput) (captureResult, error) {
		calls.Add(1)
		if input.Origin != project.Origin || input.URL != project.URL || input.ProfileDir == "" {
			t.Fatalf("capture input = %+v", input)
		}
		result := fakeCaptureResult(input.Selector)
		result.ReferencePNG = testPNG(t)
		return result, nil
	})
	h, _ := NewHandler(s, testToken)
	input := CaptureRequest{ProjectID: project.ProjectID, Selector: "main", ClientOperationID: "capture-operation"}
	body := projectBody(t, input)
	unauthorized := capturePOST(h, body, "")
	expectProjectError(t, unauthorized, 401, "unauthorized")
	created := capturePOST(h, body, testToken)
	if created.Code != 201 {
		t.Fatalf("capture: %d %s", created.Code, created.Body.String())
	}
	var snapshot ElementSnapshot
	if err := json.Unmarshal(created.Body.Bytes(), &snapshot); err != nil {
		t.Fatal(err)
	}
	if !regexpSnapshotID(snapshot.SnapshotID) || !revisionPattern.MatchString(snapshot.Revision) || snapshot.ProjectID != project.ProjectID ||
		!strings.HasPrefix(snapshot.ReferencePNG, "data:image/png;base64,") || snapshot.Diagnostics == nil || calls.Load() != 1 {
		t.Fatalf("snapshot = %+v", snapshot)
	}
	manifest, err := os.ReadFile(filepath.Join(s.dataDir, "snapshots", snapshot.SnapshotID, "manifest.json"))
	if err != nil || bytes.Contains(manifest, []byte("Captured</main>")) || bytes.Contains(manifest, []byte("data:image/png;base64,")) {
		t.Fatalf("manifest contains payload or is unavailable: %v %s", err, manifest)
	}
	restarted, err := NewService(s.dataDir, s.frontendDir)
	if err != nil {
		t.Fatal(err)
	}
	restarted.capturer = captureRendererFunc(func(context.Context, string, captureInput) (captureResult, error) {
		t.Fatal("retry called the browser")
		return captureResult{}, nil
	})
	restoredHandler, _ := NewHandler(restarted, testToken)
	read := request(restoredHandler, "/v1/snapshots/"+snapshot.SnapshotID, testToken)
	if read.Code != 200 || read.Body.String() != created.Body.String() {
		t.Fatalf("restored: %d %s", read.Code, read.Body.String())
	}
	retry := capturePOST(restoredHandler, body, testToken)
	if retry.Code != 200 || retry.Body.String() != created.Body.String() {
		t.Fatalf("retry: %d %s", retry.Code, retry.Body.String())
	}
	input.Selector = "article"
	expectProjectError(t, capturePOST(restoredHandler, projectBody(t, input), testToken), 409, "capture_operation_conflict")
	expectProjectError(t, request(restoredHandler, "/v1/snapshots/s_aaaaaaaaaaaaaaaaaaaaaaaaaa", testToken), 404, "snapshot_not_found")
}

func TestCaptureRejectsBrowserErrorsAndUnsafePackages(t *testing.T) {
	for _, test := range []struct {
		name   string
		result captureResult
		err    error
		status int
		code   string
	}{
		{name: "ambiguous selector", err: workerCaptureError("SELECTOR_AMBIGUOUS"), status: 422, code: "selector_ambiguous"},
		{name: "navigation", err: workerCaptureError("ORIGIN_MISMATCH"), status: 502, code: "source_navigation_failed"},
		{name: "script", result: fakeCaptureResult("main"), status: 502, code: "invalid_snapshot"},
		{name: "missing png", result: fakeCaptureResult("main"), status: 502, code: "invalid_snapshot"},
	} {
		t.Run(test.name, func(t *testing.T) {
			s := testService(t)
			project, _, err := s.RegisterProject(context.Background(), RegisterProjectRequest{URL: "http://localhost:3000/en", ClientOperationID: "project-errors"})
			if err != nil {
				t.Fatal(err)
			}
			result := test.result
			if test.name == "script" {
				result.Snapshot.HTML = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'"><script>alert(1)</script>`
				result.ReferencePNG = testPNG(t)
			}
			s.capturer = captureRendererFunc(func(context.Context, string, captureInput) (captureResult, error) { return result, test.err })
			h, _ := NewHandler(s, testToken)
			input := CaptureRequest{ProjectID: project.ProjectID, Selector: "main", ClientOperationID: "capture-errors"}
			response := capturePOST(h, projectBody(t, input), testToken)
			expectProjectError(t, response, test.status, test.code)
			if test.name == "navigation" && !strings.Contains(response.Body.String(), project.URL) {
				t.Fatalf("navigation error does not identify URL: %s", response.Body.String())
			}
			entries, err := os.ReadDir(s.snapshotsDir())
			if err != nil || len(entries) != 0 {
				t.Fatalf("failed capture was stored: %v %v", entries, err)
			}
		})
	}
}

func TestCaptureValidationAndCancellation(t *testing.T) {
	s := testService(t)
	h, _ := NewHandler(s, testToken)
	for _, body := range []string{"", "null", `{}`, `{"projectId":"p_aaaaaaaaaaaaaaaaaaaaaaaaaa","selector":"","clientOperationId":"capture-valid"}`, `{"projectId":"p_aaaaaaaaaaaaaaaaaaaaaaaaaa","selector":"main","clientOperationId":"short"}`} {
		expectProjectError(t, capturePOST(h, body, testToken), 400, "invalid_capture")
	}
	valid := CaptureRequest{ProjectID: "p_aaaaaaaaaaaaaaaaaaaaaaaaaa", Selector: "main", ClientOperationID: "capture-valid"}
	expectProjectError(t, capturePOST(h, projectBody(t, valid), testToken), 404, "project_not_found")
	project, _, err := s.RegisterProject(context.Background(), RegisterProjectRequest{URL: "http://localhost:3000/en", ClientOperationID: "project-cancel"})
	if err != nil {
		t.Fatal(err)
	}
	s.capturer = captureRendererFunc(func(ctx context.Context, _ string, _ captureInput) (captureResult, error) {
		<-ctx.Done()
		return captureResult{}, ctx.Err()
	})
	valid.ProjectID = project.ProjectID
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, _, err := s.CaptureElement(ctx, valid); err != context.Canceled {
		t.Fatalf("cancel: %v", err)
	}
}
