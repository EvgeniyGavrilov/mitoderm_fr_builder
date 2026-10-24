package projectconfig

import (
	"fmt"
	"path"
)

// EntityKind определяет раздел проекта; клиент не передаёт произвольный корень.
type EntityKind string

const (
	ComponentKind EntityKind = "component"
	PageKind      EntityKind = "page"
)

func (c Config) EntityRoot(kind EntityKind) (string, error) {
	switch kind {
	case ComponentKind:
		return c.Paths.ComponentsRoot, nil
	case PageKind:
		return c.Paths.PagesRoot, nil
	default:
		return "", fmt.Errorf("unsupported entity kind: %s", kind)
	}
}

// VersionLocation содержит только пути, вычисленные из проверенной карты проекта.
type VersionLocation struct{ EntityRoot, VersionRoot, IdentityPath, ContextPath, GuidelinePath string }

func (c Config) LocateVersion(kind EntityKind, id, version string) (VersionLocation, error) {
	if err := c.Validate(); err != nil {
		return VersionLocation{}, err
	}
	if !entityID.MatchString(id) || !versionID.MatchString(version) {
		return VersionLocation{}, fmt.Errorf("invalid entity id or version")
	}
	root, err := c.EntityRoot(kind)
	if err != nil {
		return VersionLocation{}, err
	}
	folder := path.Join(root, id)
	versionRoot := path.Join(folder, version)
	return VersionLocation{EntityRoot: folder, VersionRoot: versionRoot, IdentityPath: path.Join(folder, c.EntityFiles.Identity), ContextPath: path.Join(versionRoot, c.EntityFiles.AgentContext), GuidelinePath: path.Join(root, c.EntityFiles.Guidelines)}, nil
}
