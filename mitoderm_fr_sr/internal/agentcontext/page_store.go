package agentcontext

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"io"
	"mitoderm.local/service/internal/projectconfig"
	"os"
	"path"
)

// PageStore использует общий HTTP-контракт prompts, но адресует только pagesRoot.
// Пути запроса не используются как файловые пути.
type PageStore struct{ Frontend string }

func NewPageHandler(frontend string) *Handler {
	return NewHandlerWithStore(&PageStore{Frontend: frontend})
}
func (s *PageStore) open(id, version string) (*os.Root, projectconfig.Config, projectconfig.VersionLocation, error) {
	config, err := projectconfig.Load(s.Frontend)
	if err != nil {
		return nil, config, projectconfig.VersionLocation{}, err
	}
	loc, err := config.LocateVersion(projectconfig.PageKind, id, version)
	if err != nil {
		return nil, config, loc, err
	}
	root, err := os.OpenRoot(s.Frontend)
	if err != nil {
		return nil, config, loc, err
	}
	defer root.Close()
	if err = checkEntityPath(root, loc.VersionRoot); err != nil {
		return nil, config, loc, err
	}
	if err = checkEntityPath(root, loc.IdentityPath); err != nil {
		return nil, config, loc, err
	}
	data, err := root.ReadFile(loc.IdentityPath)
	if err != nil {
		return nil, config, loc, err
	}
	var identity struct {
		ID   string
		Kind string
	}
	if json.Unmarshal(data, &identity) != nil || identity.ID != id || identity.Kind != "page" {
		return nil, config, loc, fmt.Errorf("page identity mismatch")
	}
	versionRoot, err := root.OpenRoot(loc.VersionRoot)
	return versionRoot, config, loc, err
}
func readPage(root *os.Root, name string) ([]byte, error) {
	info, err := root.Lstat(name)
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || info.Mode()&os.ModeSymlink != 0 {
		return nil, fmt.Errorf("context must be a regular file")
	}
	file, err := root.Open(name)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, 65537))
	if len(data) > 65536 {
		return nil, fmt.Errorf("context too large")
	}
	return data, err
}
func (s *PageStore) Read(id, version string) (Response, error) {
	root, config, loc, err := s.open(id, version)
	if err != nil {
		return Response{}, err
	}
	defer root.Close()
	data, err := readPage(root, config.EntityFiles.AgentContext)
	if err != nil {
		return Response{}, err
	}
	var context Context
	if json.Unmarshal(data, &context) != nil || context.Kind != "page" || context.EntityID != id || context.Version != version {
		return Response{}, fmt.Errorf("page context mismatch")
	}
	if err = validatePrompts(context.Prompts); err != nil {
		return Response{}, err
	}
	context.EntityPath = id + "/" + version
	context.GuidelinePath = loc.GuidelinePath
	return Response{context, revision(data)}, nil
}
func (s *PageStore) Write(context Context) (Response, error) {
	root, config, _, err := s.open(context.EntityID, context.Version)
	if err != nil {
		return Response{}, err
	}
	defer root.Close()
	name := config.EntityFiles.AgentContext
	before, err := readPage(root, name)
	if err != nil {
		return Response{}, err
	}
	var fields map[string]json.RawMessage
	if err = json.Unmarshal(before, &fields); err != nil {
		return Response{}, err
	}
	if err = validatePrompts(context.Prompts); err != nil {
		return Response{}, err
	}
	fields["prompts"], _ = json.Marshal(context.Prompts)
	data, err := json.MarshalIndent(fields, "", "  ")
	if err != nil {
		return Response{}, err
	}
	data = append(data, '\n')
	temporary := path.Join(path.Dir(name), ".context-"+rand.Text())
	file, err := root.OpenFile(temporary, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return Response{}, err
	}
	defer root.Remove(temporary)
	_, err = file.Write(data)
	if err == nil {
		err = file.Sync()
	}
	closeErr := file.Close()
	if err != nil {
		return Response{}, err
	}
	if closeErr != nil {
		return Response{}, closeErr
	}
	if err = root.Rename(temporary, name); err != nil {
		return Response{}, err
	}
	return Response{context, revision(data)}, nil
}
