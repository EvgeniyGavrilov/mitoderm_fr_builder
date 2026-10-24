package componentbuilder

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os"

	"mitoderm.local/service/internal/projectconfig"
)

// PlacementTarget указывает конкретное вхождение, включая повтор одного компонента на странице.
type PlacementTarget struct {
	SourceFile      string  `json:"sourceFile"`
	BlockKey        string  `json:"blockKey"`
	ExpectedVersion *string `json:"expectedVersion,omitempty"`
}

// ActivatePlacement сохраняет только назначение блока. Общая рекомендуемая версия не меняется.
func ActivatePlacement(frontend string, target PlacementTarget, id, source, version string) error {
	return replacePlacement(frontend, target, id, id, source, version)
}

// replacePlacement проверяет исходное назначение и сохраняет выбранную пару компонент/версия.
func replacePlacement(frontend string, target PlacementTarget, sourceID, id, source, version string) error {
	renameMu.Lock()
	defer renameMu.Unlock()
	config, err := projectconfig.Load(frontend)
	if err != nil {
		return err
	}
	if err = validateListPath(target.SourceFile, config); err != nil {
		return err
	}
	before, err := readList(frontend, target.SourceFile)
	if err != nil {
		return err
	}
	var blocks []map[string]json.RawMessage
	if err = json.Unmarshal(before, &blocks); err != nil {
		return err
	}
	found := false
	for _, block := range blocks {
		var key, component, current string
		_ = json.Unmarshal(block["key"], &key)
		if key != target.BlockKey {
			continue
		}
		if found {
			return fmt.Errorf("ambiguous block key")
		}
		found = true
		_ = json.Unmarshal(block["componentId"], &component)
		_ = json.Unmarshal(block["version"], &current)
		if component != sourceID || (target.ExpectedVersion != nil && current != *target.ExpectedVersion && current != version) || (target.ExpectedVersion == nil && current != "" && current != source && current != version) {
			return fmt.Errorf("block changed during generation")
		}
		block["version"], _ = json.Marshal(version)
		block["componentId"], _ = json.Marshal(id)
	}
	if !found {
		return fmt.Errorf("block no longer exists")
	}
	next, err := json.MarshalIndent(blocks, "", "  ")
	if err != nil {
		return err
	}
	next = append(next, '\n')
	root, err := os.OpenRoot(frontend)
	if err != nil {
		return err
	}
	defer root.Close()
	current, err := root.ReadFile(target.SourceFile)
	if err != nil {
		return err
	}
	if !bytes.Equal(current, before) {
		return fmt.Errorf("composition changed during activation")
	}
	return replace(root, target.SourceFile, next)
}
