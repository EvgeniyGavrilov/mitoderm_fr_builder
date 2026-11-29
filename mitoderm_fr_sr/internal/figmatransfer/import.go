package figmatransfer

import (
	"archive/zip"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"unicode"
	"unicode/utf8"
)

const (
	MaxArchiveBytes  int64 = 100 << 20
	MaxExpandedBytes int64 = 1 << 30
	MaxFileBytes     int64 = 64 << 20
	MaxSourceBytes   int64 = 2 << 20
	MaxFiles               = 10000
)

// Import is an immutable catalog. Paths are relative to its private source root.
type Import struct {
	ImportID string       `json:"importId"`
	Revision string       `json:"revision"`
	Hash     string       `json:"hash"`
	Format   string       `json:"format"`
	Nodes    []ImportNode `json:"nodes"`
	Warnings []string     `json:"warnings"`
}

type ImportNode struct {
	ID                 string `json:"id"`
	Path               string `json:"path"`
	Name               string `json:"name"`
	Kind               string `json:"kind"`
	ParentID           string `json:"parentId,omitempty"`
	Size               int64  `json:"size"`
	Text               bool   `json:"text"`
	ComponentCandidate bool   `json:"componentCandidate"`
	Hash               string `json:"hash,omitempty"`
}

type importError struct {
	code, message string
	status        int
}

func (e *importError) Error() string { return e.message }
func invalid(message string) error   { return &importError{"invalid_import", message, 400} }
func limit() error {
	return &importError{"import_limit", "Превышен лимит импорта: ZIP 100 MiB, файлы 1 GiB суммарно, 64 MiB на файл, 10 000 записей", 413}
}

// cleanImportPath rejects traversal and ambiguous names before any disk access.
func cleanImportPath(name string) (string, error) {
	if !utf8.ValidString(name) || len(name) > 512 || strings.ContainsAny(name, "\\:") || strings.HasPrefix(name, "/") || strings.IndexFunc(name, unicode.IsControl) >= 0 {
		return "", invalid("Недопустимый путь в импорте")
	}
	name = strings.TrimSuffix(name, "/")
	parts := strings.Split(name, "/")
	if len(parts) > 32 {
		return "", invalid("Слишком глубокое дерево файлов")
	}
	for _, part := range parts {
		if part == "" || part == "." || part == ".." || strings.TrimSpace(part) != part || strings.HasSuffix(part, ".") {
			return "", invalid("Недопустимый путь в импорте")
		}
	}
	return name, nil
}

func excluded(name string) bool {
	for _, part := range strings.Split(name, "/") {
		if strings.HasPrefix(part, ".") || part == "node_modules" || part == "dist" || part == "build" || part == "__MACOSX" {
			return true
		}
	}
	return false
}

func fileKind(name string) (allowed, text bool) {
	switch strings.ToLower(path.Ext(name)) {
	case ".ts", ".tsx", ".js", ".jsx", ".mjs", ".css", ".scss", ".json", ".md", ".txt", ".yaml", ".yml":
		return true, true
	case ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif", ".ico", ".woff", ".woff2":
		return true, false
	default:
		return false, false
	}
}

func nodeID(name string) string {
	sum := sha256.Sum256([]byte(name))
	return "n_" + hex.EncodeToString(sum[:16])
}

var importIDPattern = regexp.MustCompile(`^i_[a-z2-7]{26}$`)

type importer struct {
	ctx     context.Context
	root    string
	catalog Import
	seen    map[string]bool
	dirs    map[string]string
	count   int
	total   int64
}

// Untrusted manifests must not turn a bounded upload into unbounded diagnostics.
func (b *importer) warn(message string) {
	if len(b.catalog.Warnings) > 1000 {
		return
	}
	if len(b.catalog.Warnings) == 1000 {
		b.catalog.Warnings = append(b.catalog.Warnings, "Остальные замечания скрыты: достигнут лимит 1000")
		return
	}
	if len(message) > 1024 {
		message = strings.ToValidUTF8(message[:1024], "") + "…"
	}
	b.catalog.Warnings = append(b.catalog.Warnings, message)
}

func (b *importer) entry(name string) (string, error) {
	b.count++
	if b.count > MaxFiles {
		return "", limit()
	}
	clean, err := cleanImportPath(name)
	if err != nil {
		return "", err
	}
	key := strings.ToLower(clean)
	if b.seen[key] {
		return "", invalid("Повторяющийся путь в импорте")
	}
	b.seen[key] = true
	return clean, nil
}

func (b *importer) directory(name string) error {
	if name == "." {
		return nil
	}
	key := strings.ToLower(name)
	if previous, ok := b.dirs[key]; ok {
		if previous != name {
			return invalid("Пути отличаются только регистром")
		}
		return nil
	}
	if err := b.directory(path.Dir(name)); err != nil {
		return err
	}
	if len(b.catalog.Nodes) >= MaxFiles {
		return limit()
	}
	if err := os.Mkdir(filepath.Join(b.root, filepath.FromSlash(name)), 0o700); err != nil {
		return invalid("Конфликт файла и каталога")
	}
	b.dirs[key] = name
	node := ImportNode{ID: nodeID(name), Path: name, Name: path.Base(name), Kind: "directory"}
	if parent := path.Dir(name); parent != "." {
		node.ParentID = nodeID(parent)
	}
	b.catalog.Nodes = append(b.catalog.Nodes, node)
	return nil
}

type contextReader struct {
	ctx    context.Context
	reader io.Reader
}

func (r contextReader) Read(p []byte) (int, error) {
	if err := r.ctx.Err(); err != nil {
		return 0, err
	}
	return r.reader.Read(p)
}

func (b *importer) file(name string, reader io.Reader) error {
	allowed, isText := fileKind(name)
	if excluded(name) || !allowed {
		b.warn("Пропущен файл: " + name)
		n, err := io.Copy(io.Discard, io.LimitReader(contextReader{b.ctx, reader}, MaxFileBytes+1))
		b.total += n
		if n > MaxFileBytes || b.total > MaxExpandedBytes {
			return limit()
		}
		return err
	}
	if err := b.directory(path.Dir(name)); err != nil {
		return err
	}
	if len(b.catalog.Nodes) >= MaxFiles {
		return limit()
	}
	file, err := os.OpenFile(filepath.Join(b.root, filepath.FromSlash(name)), os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return invalid("Конфликт путей в импорте")
	}
	hash := sha256.New()
	n, copyErr := io.Copy(io.MultiWriter(file, hash), io.LimitReader(contextReader{b.ctx, reader}, MaxFileBytes+1))
	b.total += n
	closeErr := file.Close()
	if n > MaxFileBytes || b.total > MaxExpandedBytes {
		return limit()
	}
	if copyErr != nil {
		return copyErr
	}
	if closeErr != nil {
		return closeErr
	}
	if err := os.Chmod(file.Name(), 0o400); err != nil {
		return err
	}
	ext := path.Ext(name)
	base := path.Base(name)
	node := ImportNode{ID: nodeID(name), Path: name, Name: base, Kind: "file", Size: n, Text: isText, Hash: hex.EncodeToString(hash.Sum(nil)),
		ComponentCandidate: (ext == ".tsx" || ext == ".jsx") && !strings.Contains(base, ".test.") && !strings.Contains(base, ".spec.")}
	if parent := path.Dir(name); parent != "." {
		node.ParentID = nodeID(parent)
	}
	b.catalog.Nodes = append(b.catalog.Nodes, node)
	if ext == ".scss" {
		b.warn("SCSS: preview поддерживает только CSS-совместимый синтаксис: " + name)
	}
	return nil
}

func (b *importer) archive(filename string) error {
	archive, err := zip.OpenReader(filename)
	if err != nil {
		return invalid("Не удалось прочитать ZIP-архив")
	}
	defer archive.Close()
	if len(archive.File) > MaxFiles {
		return limit()
	}
	var total uint64
	for _, file := range archive.File {
		if file.UncompressedSize64 > uint64(MaxFileBytes) || file.UncompressedSize64 > uint64(MaxExpandedBytes)-total {
			return limit()
		}
		total += file.UncompressedSize64
		name, err := b.entry(file.Name)
		if err != nil {
			return err
		}
		if file.Mode()&(os.ModeSymlink|os.ModeDevice|os.ModeNamedPipe|os.ModeSocket|os.ModeCharDevice|os.ModeIrregular) != 0 {
			return invalid("Ссылки и специальные файлы запрещены")
		}
		if file.FileInfo().IsDir() {
			if !excluded(name) {
				if err := b.directory(name); err != nil {
					return err
				}
			}
			continue
		}
		reader, err := file.Open()
		if err != nil {
			return invalid("Повреждённый ZIP-архив")
		}
		err = b.file(name, reader)
		closeErr := reader.Close()
		if errors.Is(err, zip.ErrChecksum) || errors.Is(err, zip.ErrFormat) {
			return invalid("Повреждённый ZIP-архив")
		}
		if err != nil {
			return err
		}
		if closeErr != nil {
			return closeErr
		}
	}
	return nil
}

// ImportMultipart accepts either one archive field or file:<relative path> fields.
// Everything is staged privately and becomes visible only after a complete upload.
func (s *Service) ImportMultipart(ctx context.Context, reader *multipart.Reader) (*Import, error) {
	if !s.upload.TryLock() {
		return nil, &importError{"import_busy", "Другой импорт ещё загружается. Повторите позже", 429}
	}
	defer s.upload.Unlock()
	stage, err := os.MkdirTemp(filepath.Join(s.dataDir, "imports"), ".upload-")
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(stage)
	source := filepath.Join(stage, "source")
	if err := os.Mkdir(source, 0o700); err != nil {
		return nil, err
	}
	b := importer{ctx: ctx, root: source, seen: map[string]bool{}, dirs: map[string]string{}, catalog: Import{ImportID: "i_" + strings.ToLower(rand.Text()), Nodes: []ImportNode{}, Warnings: []string{}}}
	archivePath := ""
	for {
		part, err := reader.NextPart()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return nil, err
		}
		field := part.FormName()
		if field == "archive" && b.catalog.Format == "" {
			b.catalog.Format = "zip"
			archivePath = filepath.Join(stage, "archive.zip")
			file, err := os.OpenFile(archivePath, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
			if err != nil {
				return nil, err
			}
			hash := sha256.New()
			n, copyErr := io.Copy(io.MultiWriter(file, hash), io.LimitReader(contextReader{ctx, part}, MaxArchiveBytes+1))
			closeErr := file.Close()
			if n > MaxArchiveBytes {
				return nil, limit()
			}
			if copyErr != nil {
				return nil, copyErr
			}
			if closeErr != nil {
				return nil, closeErr
			}
			b.catalog.Hash = hex.EncodeToString(hash.Sum(nil))
		} else if strings.HasPrefix(field, "file:") && b.catalog.Format != "zip" {
			b.catalog.Format = "folder"
			name, err := b.entry(strings.TrimPrefix(field, "file:"))
			if err != nil {
				return nil, err
			}
			if err := b.file(name, part); err != nil {
				return nil, err
			}
		} else {
			return nil, invalid("Выберите один ZIP-архив или одну папку")
		}
		if err := part.Close(); err != nil {
			return nil, err
		}
	}
	if archivePath != "" {
		if err := b.archive(archivePath); err != nil {
			return nil, err
		}
		if err := os.Chmod(archivePath, 0o400); err != nil {
			return nil, err
		}
	}
	files := 0
	for _, node := range b.catalog.Nodes {
		if node.Kind == "file" {
			files++
		}
	}
	if files == 0 {
		return nil, invalid("В импорте нет поддерживаемых исходников или изображений")
	}
	sort.Slice(b.catalog.Nodes, func(i, j int) bool { return b.catalog.Nodes[i].Path < b.catalog.Nodes[j].Path })
	if b.catalog.Format == "folder" {
		hash := sha256.New()
		for _, node := range b.catalog.Nodes {
			if node.Kind == "file" {
				fmt.Fprintf(hash, "%s\x00%s\n", node.Path, node.Hash)
			}
		}
		b.catalog.Hash = hex.EncodeToString(hash.Sum(nil))
	}
	b.catalog.Revision = b.catalog.Hash
	b.dependencies(s.frontendDir)
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	data, err := json.Marshal(b.catalog)
	if err != nil {
		return nil, err
	}
	if len(data) > 16<<20 {
		return nil, limit()
	}
	if err := os.WriteFile(filepath.Join(stage, "import.json"), data, 0o400); err != nil {
		return nil, err
	}
	if err := os.Rename(stage, filepath.Join(s.dataDir, "imports", b.catalog.ImportID)); err != nil {
		return nil, err
	}
	return &b.catalog, nil
}

func (b *importer) dependencies(frontend string) {
	type manifest struct {
		Dependencies     map[string]string `json:"dependencies"`
		DevDependencies  map[string]string `json:"devDependencies"`
		PeerDependencies map[string]string `json:"peerDependencies"`
	}
	var host manifest
	data, _ := os.ReadFile(filepath.Join(frontend, "package.json"))
	_ = json.Unmarshal(data, &host)
	available := map[string]string{}
	for _, group := range []map[string]string{host.Dependencies, host.DevDependencies, host.PeerDependencies} {
		for name, version := range group {
			available[name] = version
		}
	}
	for _, node := range b.catalog.Nodes {
		if node.Name != "package.json" || node.Size > MaxSourceBytes {
			continue
		}
		var pkg manifest
		data, err := os.ReadFile(filepath.Join(b.root, filepath.FromSlash(node.Path)))
		if err != nil || json.Unmarshal(data, &pkg) != nil {
			b.warn("Не удалось прочитать " + node.Path)
			continue
		}
		for name, version := range pkg.Dependencies {
			if hostVersion, ok := available[name]; !ok {
				b.warn("Зависимость отсутствует в приложении: " + name)
			} else if hostVersion != version {
				b.warn("Нужна проверка версии зависимости: " + name + " (" + version + "; в приложении " + hostVersion + ")")
			}
		}
	}
	sort.Strings(b.catalog.Warnings)
}

func (s *Service) ReadImport(id string) (*Import, error) {
	if !importIDPattern.MatchString(id) {
		return nil, os.ErrNotExist
	}
	root, err := os.OpenRoot(filepath.Join(s.dataDir, "imports"))
	if err != nil {
		return nil, err
	}
	defer root.Close()
	file, err := root.Open(id + "/import.json")
	if err != nil {
		return nil, err
	}
	defer file.Close()
	var catalog Import
	if err := json.NewDecoder(io.LimitReader(file, 16<<20)).Decode(&catalog); err != nil {
		return nil, err
	}
	if catalog.ImportID != id {
		return nil, invalid("Некорректный каталог импорта")
	}
	return &catalog, nil
}

type Source struct {
	NodeID    string `json:"nodeId"`
	Path      string `json:"path"`
	Content   string `json:"content"`
	MediaType string `json:"mediaType"`
}

func (s *Service) ReadSource(id, nodeID string) (*Source, error) {
	catalog, err := s.ReadImport(id)
	if err != nil {
		return nil, err
	}
	for _, node := range catalog.Nodes {
		if node.ID != nodeID {
			continue
		}
		if !node.Text || node.Kind != "file" {
			return nil, &importError{"source_not_text", "Этот файл доступен только как ресурс preview", 415}
		}
		if node.Size > MaxSourceBytes {
			return nil, &importError{"source_limit", "Исходник превышает лимит просмотра 2 MiB", 413}
		}
		if _, err := cleanImportPath(node.Path); err != nil {
			return nil, err
		}
		root, err := os.OpenRoot(filepath.Join(s.dataDir, "imports", id, "source"))
		if err != nil {
			return nil, err
		}
		defer root.Close()
		file, err := root.Open(filepath.FromSlash(node.Path))
		if err != nil {
			return nil, err
		}
		defer file.Close()
		data, err := io.ReadAll(io.LimitReader(file, MaxSourceBytes+1))
		if err != nil {
			return nil, err
		}
		if int64(len(data)) > MaxSourceBytes {
			return nil, limit()
		}
		if !utf8.Valid(data) || strings.ContainsRune(string(data), 0) {
			return nil, &importError{"source_not_text", "Файл не содержит UTF-8 текст", 415}
		}
		return &Source{NodeID: node.ID, Path: node.Path, Content: string(data), MediaType: "text/plain; charset=utf-8"}, nil
	}
	return nil, os.ErrNotExist
}
