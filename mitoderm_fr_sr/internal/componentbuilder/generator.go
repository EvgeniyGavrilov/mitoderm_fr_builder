// Package componentbuilder готовит заготовку секции без AI и без записи на диск.
package componentbuilder

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"mitoderm.local/service/internal/projectconfig"
	"strings"
)

// Request задаёт существующий список; сервер проверяет допустимость пути.
type Request struct {
	SourceFile       string    `json:"sourceFile"`
	ExpectedRevision string    `json:"expectedRevision"`
	Label            string    `json:"label"`
	Placement        Placement `json:"placement"`
}

// Placement описывает соседей; nil означает начало или конец списка.
type Placement struct {
	AfterKey  *string `json:"afterKey"`
	BeforeKey *string `json:"beforeKey"`
}

// Snapshot передаёт доверенный серверный код после чтения файлов проекта.
type Snapshot struct {
	FrontendRoot string // Доверенный путь frontend, определённый сервером.
	List         []byte // Исходные байты списка важны для проверки ревизии.
	Versions     []byte // Содержимое component-versions.json.
}

// Plan можно показать пользователю до записи. Пути относительны корню frontend.
type Plan struct {
	componentsRoot string // Пути фиксируются при подготовке, apply не перечитывает карту.
	versionsPath   string
	ComponentID    string            `json:"componentId"`
	BlockKey       string            `json:"blockKey"`
	ListPath       string            `json:"listPath"`
	List           json.RawMessage   `json:"list"`
	Versions       json.RawMessage   `json:"versions"`
	Files          map[string]string `json:"files"`
}

// Revision возвращает хеш именно прочитанного файла, включая форматирование.
func Revision(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

// Generate ничего не меняет: при ошибке возвращается пустой план.
func Generate(req Request, snapshot Snapshot) (Plan, error) {
	config, err := projectconfig.Load(snapshot.FrontendRoot)
	if err != nil {
		return Plan{}, err
	}
	return generateWithConfig(req, snapshot, config)
}

// generateWithConfig использует один снимок карты на всю операцию создания.
func generateWithConfig(req Request, snapshot Snapshot, config projectconfig.Config) (Plan, error) {
	if err := validateListPath(req.SourceFile, config); err != nil {
		return Plan{}, err
	}
	if strings.TrimSpace(req.Label) == "" {
		return Plan{}, fmt.Errorf("label не должен быть пустым")
	}
	if req.ExpectedRevision != Revision(snapshot.List) {
		return Plan{}, fmt.Errorf("список изменился: обновите место вставки")
	}
	// RawMessage сохраняет неизвестные поля существующих записей, включая props.
	var blocks []map[string]json.RawMessage
	if err := json.Unmarshal(snapshot.List, &blocks); err != nil || blocks == nil {
		return Plan{}, fmt.Errorf("ожидался JSON-массив секций")
	}
	// Случайный ID используется как key и имя папки; пользователь не задаёт пути.
	random := make([]byte, 16)
	if _, err := rand.Read(random); err != nil {
		return Plan{}, fmt.Errorf("создание ID: %w", err)
	}
	id := "component_" + hex.EncodeToString(random)
	position, err := insertionIndex(blocks, req.Placement, id)
	if err != nil {
		return Plan{}, err
	}
	var versions map[string]string
	if err := json.Unmarshal(snapshot.Versions, &versions); err != nil || versions == nil {
		return Plan{}, fmt.Errorf("некорректный JSON версий")
	}
	if _, exists := versions[id]; exists {
		return Plan{}, fmt.Errorf("компонент %s уже зарегистрирован", id)
	}
	// У каждого экземпляра собственный ID; одинаковые подписи разрешены.
	entry := map[string]json.RawMessage{
		"key": jsonString(id), "componentId": jsonString(id),
		"label": jsonString(req.Label), "props": json.RawMessage("{}"),
	}
	blocks = append(blocks, nil)
	copy(blocks[position+1:], blocks[position:])
	blocks[position] = entry
	versions[id] = "v1"
	// Эти структуры содержат только проверенные JSON-значения; Marshal не может отказать.
	list, _ := json.MarshalIndent(blocks, "", "  ")
	versionData, _ := json.MarshalIndent(versions, "", "  ")
	files, err := copyConfiguredTemplate(snapshot.FrontendRoot, id, config)
	if err != nil {
		return Plan{}, err
	}
	return Plan{
		ComponentID: id, BlockKey: id,
		componentsRoot: config.Paths.ComponentsRoot, versionsPath: config.Paths.LegacyVersions,
		ListPath: req.SourceFile,
		List:     list, Versions: versionData, Files: files,
	}, nil
}

// insertionIndex проверяет весь список и требует точного соседства обеих границ.
func insertionIndex(blocks []map[string]json.RawMessage, placement Placement, name string) (int, error) {
	keys := make(map[string]int, len(blocks))
	for i, block := range blocks {
		var key, componentID string
		if json.Unmarshal(block["key"], &key) != nil || key == "" {
			return 0, fmt.Errorf("запись %d не имеет key", i)
		}
		if _, exists := keys[key]; exists {
			return 0, fmt.Errorf("ключ %s повторяется", key)
		}
		_ = json.Unmarshal(block["componentId"], &componentID)
		if key == name || componentID == name {
			return 0, fmt.Errorf("компонент или ключ %s уже существует", name)
		}
		keys[key] = i
	}
	position := 0
	if placement.AfterKey != nil {
		i, exists := keys[*placement.AfterKey]
		if !exists {
			return 0, fmt.Errorf("afterKey не найден")
		}
		position = i + 1
	}
	if placement.BeforeKey == nil {
		if position != len(blocks) {
			return 0, fmt.Errorf("beforeKey=null допустим только в конце")
		}
	} else if i, exists := keys[*placement.BeforeKey]; !exists || i != position {
		return 0, fmt.Errorf("указанные блоки не являются соседями")
	}
	return position, nil
}

// jsonString экранирует пользовательскую подпись как данные, а не как исходный код.
func jsonString(value string) json.RawMessage {
	result, _ := json.Marshal(value)
	return result
}
