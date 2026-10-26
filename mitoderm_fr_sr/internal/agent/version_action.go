package agent

import (
	"context"
	"encoding/json"
	"fmt"
	"path"
	"strings"

	"mitoderm.local/service/internal/promptcontext"
)

const versionChip = "[copy_version]"

// versionAction задаёт действие, а не произвольную функцию или файловый путь клиента.
type versionAction struct {
	root          string
	OperationID   string `json:"operationId"`
	ComponentID   string `json:"componentId,omitempty"`
	Kind          string `json:"kind,omitempty"`
	EntityID      string `json:"entityId,omitempty"`
	SourceVersion string `json:"sourceVersion"`
}

// prepareWithVersionAction гарантирует порядок: копия -> источники -> отправка модели.
// Повторения одного chip используют одну копию. Ошибка не запускает следующий этап.
func prepareWithVersionAction(ctx context.Context, text string, raw json.RawMessage, action *versionAction, copyVersion func(string, string, string) (string, error), resolve func(context.Context, string) (promptcontext.Prepared, error)) (promptcontext.Prepared, json.RawMessage, error) {
	hasChip := strings.Contains(text, versionChip)
	if hasChip != (action != nil) {
		return promptcontext.Prepared{}, nil, fmt.Errorf("copy_version chip and action must be provided together")
	}
	if !hasChip {
		prepared, err := resolve(ctx, text)
		return prepared, raw, err
	}
	var target map[string]json.RawMessage
	if err := json.Unmarshal(raw, &target); err != nil || target == nil {
		return promptcontext.Prepared{}, nil, fmt.Errorf("component context required")
	}
	idField, pathField, expectedID := "componentId", "componentPath", action.ComponentID
	if action.Kind == "page" {
		idField, pathField, expectedID = "entityId", "entityPath", action.EntityID
	}
	var kind string
	_ = json.Unmarshal(target["kind"], &kind)
	if (kind == "page") != (action.Kind == "page") || (action.Kind != "" && action.Kind != "component" && action.Kind != "page") {
		return promptcontext.Prepared{}, nil, fmt.Errorf("entity kind mismatch")
	}
	var id, source string
	if json.Unmarshal(target[idField], &id) != nil || json.Unmarshal(target["version"], &source) != nil || id != expectedID || source != action.SourceVersion {
		return promptcontext.Prepared{}, nil, fmt.Errorf("copy action does not match selected component")
	}
	if err := ctx.Err(); err != nil {
		return promptcontext.Prepared{}, nil, err
	}
	version, err := copyVersion(id, source, action.OperationID)
	if err != nil {
		return promptcontext.Prepared{}, nil, err
	}
	destination := id + "/" + version
	for key, value := range map[string]string{idField: id, "version": version, pathField: destination} {
		target[key], _ = json.Marshal(value)
	}
	target["preparedVersion"], _ = json.Marshal(map[string]string{"operationId": action.OperationID, "sourceVersion": source, "status": "prepared"})
	updated, err := json.Marshal(target)
	if err != nil {
		return promptcontext.Prepared{}, nil, err
	}
	text = strings.ReplaceAll(text, versionChip, "prepared-version:"+destination)
	prepared, err := resolve(ctx, text)
	if err != nil {
		return promptcontext.Prepared{}, nil, err
	}
	root := action.root
	if root == "" {
		root = "src/app/components"
	}
	if action.Kind == "page" && action.root == "" {
		var guideline string
		_ = json.Unmarshal(target["guidelinePath"], &guideline)
		root = path.Dir(guideline)
	}
	prepared.Prompt = "Результат действия Go: подготовлена копия версии в " + root + "/" + destination + ". Изменяй содержимое этой новой версии. Исходную версию " + source + " не изменяй. Не копируй версию повторно и не меняй index.ts/default: публикация выполняется отдельно.\n\n" + prepared.Prompt
	return prepared, updated, nil
}
