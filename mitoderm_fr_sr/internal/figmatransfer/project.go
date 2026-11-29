package figmatransfer

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/netip"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

const (
	maxProjects             = 1000
	maxProjectRegistryBytes = 4 << 20
)

var (
	projectIDPattern   = regexp.MustCompile(`^p_[a-z2-7]{26}$`)
	operationIDPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{8,128}$`)
	revisionPattern    = regexp.MustCompile(`^[a-f0-9]{64}$`)
)

// RegisterProjectRequest explicitly associates a running local page with optional imported sources.
// Registration does not fetch the URL, install dependencies, or take ownership of a process.
type RegisterProjectRequest struct {
	Name              string `json:"name,omitempty"`
	URL               string `json:"url"`
	ImportID          string `json:"importId,omitempty"`
	ClientOperationID string `json:"clientOperationId"`
}

// SourceProject is a persisted origin binding. SourceRevision comes from the immutable import.
// RuntimeMode external means the service neither started nor owns the source process.
type SourceProject struct {
	ProjectID      string    `json:"projectId"`
	Revision       string    `json:"revision"`
	Name           string    `json:"name"`
	URL            string    `json:"url"`
	Origin         string    `json:"origin"`
	ImportID       string    `json:"importId,omitempty"`
	SourceRevision string    `json:"sourceRevision,omitempty"`
	RuntimeMode    string    `json:"runtimeMode"`
	CreatedAt      time.Time `json:"createdAt"`
}

type projectEntry struct {
	Project     SourceProject `json:"project"`
	OperationID string        `json:"operationId"`
	RequestHash string        `json:"requestHash"`
}

type projectRegistry struct {
	SchemaVersion int            `json:"schemaVersion"`
	Entries       []projectEntry `json:"entries"`
}

func projectError(code, message string, status int) error {
	return &importError{code: code, message: message, status: status}
}

// normalizeProjectURL accepts explicit loopback hosts only, without DNS resolution.
// localhost and 127.0.0.1 intentionally remain different browser origins.
func normalizeProjectURL(raw string) (page, origin string, err error) {
	bad := projectError("invalid_project_url", "Укажите HTTP(S) URL с localhost или loopback IP, без логина и пароля", 400)
	if len(raw) > 2048 || !utf8.ValidString(raw) || strings.Contains(raw, "\\") || strings.IndexFunc(raw, unicode.IsControl) >= 0 {
		return "", "", bad
	}
	u, parseErr := url.Parse(strings.TrimSpace(raw))
	if parseErr != nil || u.Opaque != "" || u.User != nil || u.Host == "" || (u.Scheme != "http" && u.Scheme != "https") {
		return "", "", bad
	}
	host := strings.ToLower(u.Hostname())
	if host != "localhost" {
		ip, err := netip.ParseAddr(host)
		if err != nil || !ip.IsLoopback() || ip.Zone() != "" {
			return "", "", bad
		}
		host = ip.String()
	}
	port := u.Port()
	if strings.HasSuffix(u.Host, ":") {
		return "", "", bad
	}
	if port != "" {
		n, err := strconv.Atoi(port)
		if err != nil || n < 1 || n > 65535 {
			return "", "", bad
		}
		port = strconv.Itoa(n)
	}
	if (u.Scheme == "http" && port == "80") || (u.Scheme == "https" && port == "443") {
		port = ""
	}
	u.Host = host
	if strings.Contains(host, ":") {
		u.Host = "[" + host + "]"
	}
	if port != "" {
		u.Host = net.JoinHostPort(host, port)
	}
	if u.Path == "" {
		u.Path = "/"
	}
	return u.String(), u.Scheme + "://" + u.Host, nil
}

func normalizeProjectRequest(input RegisterProjectRequest) (RegisterProjectRequest, string, error) {
	page, origin, err := normalizeProjectURL(input.URL)
	if err != nil {
		return input, "", err
	}
	input.URL = page
	input.Name = strings.TrimSpace(input.Name)
	if input.Name == "" {
		input.Name = origin
	}
	if !utf8.ValidString(input.Name) || len(input.Name) > 256 || strings.IndexFunc(input.Name, unicode.IsControl) >= 0 {
		return input, "", projectError("invalid_project", "Название проекта должно содержать не более 256 bytes без управляющих символов", 400)
	}
	if !operationIDPattern.MatchString(input.ClientOperationID) {
		return input, "", projectError("invalid_project", "clientOperationId: от 8 до 128 букв, цифр, дефисов или подчёркиваний", 400)
	}
	if input.ImportID != "" && !importIDPattern.MatchString(input.ImportID) {
		return input, "", projectError("invalid_project", "Некорректный importId", 400)
	}
	return input, origin, nil
}

func projectHash(value any) string {
	data, _ := json.Marshal(value)
	hash := sha256.Sum256(data)
	return hex.EncodeToString(hash[:])
}

func projectRevision(project SourceProject) string {
	project.Revision = ""
	return projectHash(project)
}

// RegisterProject atomically persists one binding per exact normalized origin.
// The bool distinguishes a new record (201) from an idempotent retry (200).
func (s *Service) RegisterProject(ctx context.Context, input RegisterProjectRequest) (*SourceProject, bool, error) {
	input, origin, err := normalizeProjectRequest(input)
	if err != nil {
		return nil, false, err
	}
	if err := ctx.Err(); err != nil {
		return nil, false, err
	}
	sourceRevision := ""
	if input.ImportID != "" {
		catalog, err := s.ReadImport(input.ImportID)
		if errors.Is(err, os.ErrNotExist) {
			return nil, false, projectError("project_source_not_found", "Импорт исходников не найден", 404)
		}
		if err != nil {
			return nil, false, err
		}
		if !revisionPattern.MatchString(catalog.Revision) {
			return nil, false, fmt.Errorf("invalid import revision")
		}
		sourceRevision = catalog.Revision
	}
	s.projects.Lock()
	defer s.projects.Unlock()
	registry, err := s.loadProjects()
	if err != nil {
		return nil, false, err
	}
	fingerprint := projectHash(input)
	for _, entry := range registry.Entries {
		if entry.OperationID == input.ClientOperationID {
			if entry.RequestHash != fingerprint {
				return nil, false, projectError("project_operation_conflict", "Этот clientOperationId уже использован для другого запроса", 409)
			}
			project := entry.Project
			return &project, false, nil
		}
	}
	for _, entry := range registry.Entries {
		if entry.Project.Origin == origin {
			if entry.Project.URL == input.URL && entry.Project.SourceRevision == sourceRevision {
				project := entry.Project
				return &project, false, nil
			}
			return nil, false, projectError("project_origin_conflict", "Этот origin уже связан с проектом; автоматическая смена исходников запрещена", 409)
		}
	}
	if len(registry.Entries) >= maxProjects {
		return nil, false, projectError("project_limit", "Достигнут лимит 1000 зарегистрированных проектов", 413)
	}
	project := SourceProject{ProjectID: "p_" + strings.ToLower(rand.Text()), Name: input.Name, URL: input.URL,
		Origin: origin, ImportID: input.ImportID, SourceRevision: sourceRevision, RuntimeMode: "external", CreatedAt: time.Now().UTC()}
	project.Revision = projectRevision(project)
	registry.Entries = append(registry.Entries, projectEntry{Project: project, OperationID: input.ClientOperationID, RequestHash: fingerprint})
	if err := s.saveProjects(ctx, registry); err != nil {
		return nil, false, err
	}
	return &project, true, nil
}

// ListProjects returns persisted registrations without probing their URLs or exposing operation keys.
func (s *Service) ListProjects() ([]SourceProject, error) {
	s.projects.Lock()
	defer s.projects.Unlock()
	registry, err := s.loadProjects()
	if err != nil {
		return nil, err
	}
	projects := make([]SourceProject, 0, len(registry.Entries))
	for _, entry := range registry.Entries {
		projects = append(projects, entry.Project)
	}
	return projects, nil
}

// ReadProject loads a registration by stable ID. It does not claim the application is running.
func (s *Service) ReadProject(id string) (*SourceProject, error) {
	if !projectIDPattern.MatchString(id) {
		return nil, projectError("project_not_found", "Проект не найден", 404)
	}
	projects, err := s.ListProjects()
	if err != nil {
		return nil, err
	}
	for _, project := range projects {
		if project.ProjectID == id {
			return &project, nil
		}
	}
	return nil, projectError("project_not_found", "Проект не найден", 404)
}

// The bounded single-file registry keeps origin ownership and retry records in one commit.
// One service process owns dataDir, as with the existing import store.
func (s *Service) loadProjects() (*projectRegistry, error) {
	root, err := os.OpenRoot(s.dataDir)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	file, err := root.Open("projects.json")
	if errors.Is(err, os.ErrNotExist) {
		return &projectRegistry{SchemaVersion: 1, Entries: []projectEntry{}}, nil
	}
	if err != nil {
		return nil, err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, maxProjectRegistryBytes+1))
	if err != nil {
		return nil, err
	}
	if len(data) > maxProjectRegistryBytes {
		return nil, fmt.Errorf("project registry exceeds limit")
	}
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	var registry projectRegistry
	if err := decoder.Decode(&registry); err != nil {
		return nil, err
	}
	if decoder.Decode(&struct{}{}) != io.EOF || registry.SchemaVersion != 1 || registry.Entries == nil || len(registry.Entries) > maxProjects {
		return nil, fmt.Errorf("invalid project registry")
	}
	ids, origins, operations := map[string]bool{}, map[string]bool{}, map[string]bool{}
	for _, entry := range registry.Entries {
		p := entry.Project
		input, origin, err := normalizeProjectRequest(RegisterProjectRequest{Name: p.Name, URL: p.URL, ImportID: p.ImportID, ClientOperationID: entry.OperationID})
		if err != nil || input.Name != p.Name || input.URL != p.URL || origin != p.Origin || !projectIDPattern.MatchString(p.ProjectID) ||
			p.RuntimeMode != "external" || p.CreatedAt.IsZero() || p.Revision != projectRevision(p) || entry.RequestHash != projectHash(input) ||
			(p.ImportID == "" && p.SourceRevision != "") || (p.ImportID != "" && !revisionPattern.MatchString(p.SourceRevision)) ||
			ids[p.ProjectID] || origins[p.Origin] || operations[entry.OperationID] {
			return nil, fmt.Errorf("invalid project registry record")
		}
		ids[p.ProjectID], origins[p.Origin], operations[entry.OperationID] = true, true, true
	}
	return &registry, nil
}

func (s *Service) saveProjects(ctx context.Context, registry *projectRegistry) error {
	data, err := json.Marshal(registry)
	if err != nil {
		return err
	}
	if len(data) > maxProjectRegistryBytes {
		return projectError("project_limit", "Превышен лимит реестра проектов", 413)
	}
	root, err := os.OpenRoot(s.dataDir)
	if err != nil {
		return err
	}
	defer root.Close()
	name := ".projects-" + rand.Text() + ".tmp"
	file, err := root.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(name)
	_, writeErr := file.Write(data)
	if writeErr == nil {
		writeErr = file.Sync()
	}
	closeErr := file.Close()
	if writeErr != nil {
		return writeErr
	}
	if closeErr != nil {
		return closeErr
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	return root.Rename(name, "projects.json")
}
