package figmatransfer

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

type zipEntry struct {
	name, content string
	mode          os.FileMode
}

func testZIP(t *testing.T, entries ...zipEntry) []byte {
	t.Helper()
	var data bytes.Buffer
	writer := zip.NewWriter(&data)
	for _, entry := range entries {
		header := &zip.FileHeader{Name: entry.name, Method: zip.Deflate}
		header.SetMode(entry.mode)
		file, err := writer.CreateHeader(header)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := io.WriteString(file, entry.content); err != nil {
			t.Fatal(err)
		}
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	return data.Bytes()
}
func upload(t *testing.T, handler http.Handler, fields map[string][]byte) *httptest.ResponseRecorder {
	t.Helper()
	var data bytes.Buffer
	writer := multipart.NewWriter(&data)
	for field, content := range fields {
		part, err := writer.CreateFormFile(field, "upload")
		if err != nil {
			t.Fatal(err)
		}
		if _, err := part.Write(content); err != nil {
			t.Fatal(err)
		}
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest("POST", "/v1/imports", &data)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+testToken)
	res := httptest.NewRecorder()
	handler.ServeHTTP(res, req)
	return res
}
func TestImportZIPAndFolderSurviveRestart(t *testing.T) {
	for _, format := range []string{"zip", "folder"} {
		t.Run(format, func(t *testing.T) {
			service := testService(t)
			handler, _ := NewHandler(service, testToken)
			entries := []zipEntry{{"project/src/Card.tsx", `import './shared.css'; export function Card() { return <div>hello</div> }`, 0600}, {"project/src/shared.css", "div { color: red }", 0600}, {"project/src/picture.svg", "<svg />", 0600}, {"project/package.json", `{"dependencies":{"next":"^14"}}`, 0600}, {"project/.env", "PRIVATE_VALUE", 0600}, {"project/node_modules/code.js", "doNotRun()", 0600}}
			fields := map[string][]byte{}
			if format == "zip" {
				fields["archive"] = testZIP(t, entries...)
			} else {
				for _, entry := range entries {
					fields["file:"+entry.name] = []byte(entry.content)
				}
			}
			response := upload(t, handler, fields)
			if response.Code != 201 {
				t.Fatalf("upload: %d %s", response.Code, response.Body.String())
			}
			var catalog Import
			if err := json.Unmarshal(response.Body.Bytes(), &catalog); err != nil {
				t.Fatal(err)
			}
			if !importIDPattern.MatchString(catalog.ImportID) || len(catalog.Hash) != 64 || len(catalog.Warnings) < 3 {
				t.Fatalf("bad catalog: %+v", catalog)
			}
			restarted, err := NewService(service.dataDir, service.frontendDir)
			if err != nil {
				t.Fatal(err)
			}
			restored, err := restarted.ReadImport(catalog.ImportID)
			if err != nil || restored.Hash != catalog.Hash {
				t.Fatalf("restore: %v", err)
			}
			files := 0
			for _, node := range restored.Nodes {
				if node.Kind != "file" {
					continue
				}
				files++
				if strings.Contains(node.Path, ".env") || strings.Contains(node.Path, "node_modules") {
					t.Fatal("private or excluded file exposed")
				}
				source, err := restarted.ReadSource(catalog.ImportID, node.ID)
				if node.Text {
					if err != nil || source.Path != node.Path {
						t.Fatalf("source: %v", err)
					}
				} else if err == nil {
					t.Fatal("binary exposed as text")
				}
			}
			if files != 4 {
				t.Fatalf("files: %d", files)
			}
			repeat := upload(t, handler, fields)
			var second Import
			_ = json.Unmarshal(repeat.Body.Bytes(), &second)
			if repeat.Code != 201 || second.ImportID == catalog.ImportID || second.Hash != catalog.Hash {
				t.Fatal("repeat must create a separate immutable import with the same hash")
			}
		})
	}
}
func TestRejectUnsafeArchivesAtomically(t *testing.T) {
	cases := map[string][]zipEntry{
		"traversal": {{"../escape.ts", "bad", 0600}}, "absolute": {{"/escape.ts", "bad", 0600}}, "windows": {{`C:\escape.ts`, "bad", 0600}},
		"backslash": {{`a\..\escape.ts`, "bad", 0600}}, "dot": {{"src/./file.ts", "bad", 0600}}, "symlink": {{"link", "outside", os.ModeSymlink | 0777}},
		"duplicate": {{"a.ts", "one", 0600}, {"a.ts", "two", 0600}}, "case": {{"A.ts", "one", 0600}, {"a.ts", "two", 0600}},
		"case directory": {{"Src/a.ts", "one", 0600}, {"src/b.ts", "two", 0600}}, "conflict": {{"src.ts", "one", 0600}, {"src.ts/b.ts", "two", 0600}},
	}
	for name, entries := range cases {
		t.Run(name, func(t *testing.T) {
			service := testService(t)
			handler, _ := NewHandler(service, testToken)
			response := upload(t, handler, map[string][]byte{"archive": testZIP(t, entries...)})
			if response.Code != 400 {
				t.Fatalf("status: %d %s", response.Code, response.Body.String())
			}
			children, err := os.ReadDir(filepath.Join(service.dataDir, "imports"))
			if err != nil || len(children) != 0 {
				t.Fatalf("partial import remained: %v %v", children, err)
			}
		})
	}
}
func TestUploadLimitsCancellationAndRootConfinement(t *testing.T) {
	service := testService(t)
	handler, _ := NewHandler(service, testToken)
	response := upload(t, handler, map[string][]byte{"file:../escape.ts": []byte("x")})
	if response.Code != 400 {
		t.Fatalf("folder traversal: %d", response.Code)
	}
	response = upload(t, handler, map[string][]byte{"archive": []byte("not a ZIP")})
	if response.Code != 400 {
		t.Fatalf("invalid ZIP: %d", response.Code)
	}
	if _, err := service.ReadImport("../escape"); !os.IsNotExist(err) {
		t.Fatal("invalid ID accepted")
	}
	b := importer{ctx: context.Background(), root: t.TempDir(), count: MaxFiles, seen: map[string]bool{}}
	if _, err := b.entry("a.ts"); err == nil {
		t.Fatal("entry count limit ignored")
	}
	b = importer{ctx: context.Background(), root: t.TempDir(), total: MaxExpandedBytes, dirs: map[string]string{}}
	if err := b.file("a.ts", strings.NewReader("x")); err == nil {
		t.Fatal("expanded size limit ignored")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, _ := writer.CreateFormFile("file:Card.tsx", "Card.tsx")
	_, _ = io.WriteString(part, "export const Card=()=>null")
	_ = writer.Close()
	if _, err := service.ImportMultipart(ctx, multipart.NewReader(&body, writer.Boundary())); err == nil {
		t.Fatal("cancelled upload persisted")
	}
	response = upload(t, handler, map[string][]byte{"file:a.ts": []byte("source")})
	var catalog Import
	_ = json.Unmarshal(response.Body.Bytes(), &catalog)
	outside := filepath.Join(t.TempDir(), "outside.ts")
	_ = os.WriteFile(outside, []byte("SECRET"), 0600)
	inside := filepath.Join(service.dataDir, "imports", catalog.ImportID, "source", "a.ts")
	if err := os.Remove(inside); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, inside); err != nil {
		t.Fatal(err)
	}
	if _, err := service.ReadSource(catalog.ImportID, nodeID("a.ts")); err == nil {
		t.Fatal("source escaped import root")
	}
}
func FuzzCleanImportPath(f *testing.F) {
	for _, name := range []string{"src/Card.tsx", "../escape", "C:\\file.ts", "a//b", "a/./b", "/absolute", "a/"} {
		f.Add(name)
	}
	f.Fuzz(func(t *testing.T, name string) {
		clean, err := cleanImportPath(name)
		if err != nil {
			return
		}
		if !filepath.IsLocal(filepath.FromSlash(clean)) || strings.ContainsAny(clean, "\\:") {
			t.Fatalf("unsafe path accepted: %q", clean)
		}
	})
}

func TestRealNextProjectFixture(t *testing.T) {
	service := testService(t)
	handler, _ := NewHandler(service, testToken)
	fixture := filepath.Join("testdata", "next-project")
	fields := map[string][]byte{}
	err := filepath.WalkDir(fixture, func(name string, entry os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.IsDir() {
			return nil
		}
		relative, err := filepath.Rel(fixture, name)
		if err != nil {
			return err
		}
		data, err := os.ReadFile(name)
		if err != nil {
			return err
		}
		fields["file:next-project/"+filepath.ToSlash(relative)] = data
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	response := upload(t, handler, fields)
	if response.Code != 201 {
		t.Fatalf("fixture upload: %d %s", response.Code, response.Body.String())
	}
	var catalog Import
	if err := json.Unmarshal(response.Body.Bytes(), &catalog); err != nil {
		t.Fatal(err)
	}
	if len(fields) != 9 {
		t.Fatalf("fixture changed: %d files", len(fields))
	}
	warnings := strings.Join(catalog.Warnings, "\n")
	if !strings.Contains(warnings, "next") || !strings.Contains(warnings, "SCSS") {
		t.Fatalf("unsupported dependencies not diagnosed: %s", warnings)
	}
	source, err := service.ReadSource(catalog.ImportID, nodeID("next-project/src/components/Product/ProductMedia.tsx"))
	if err != nil || !strings.Contains(source.Content, "next/image") {
		t.Fatalf("fixture source: %v", err)
	}
}

func TestImportDiagnosticsAreBounded(t *testing.T) {
	b := importer{}
	for i := 0; i < 2000; i++ {
		b.warn(strings.Repeat("long warning ", 1000))
	}
	if len(b.catalog.Warnings) != 1001 {
		t.Fatalf("warning count: %d", len(b.catalog.Warnings))
	}
	for _, warning := range b.catalog.Warnings {
		if len(warning) > 1027 {
			t.Fatal("unbounded warning")
		}
	}
}
