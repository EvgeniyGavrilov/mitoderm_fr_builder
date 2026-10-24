package agent

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"mitoderm.local/service/internal/promptcontext"
)

const versionChip = "[copy_version]"

// versionAction задаёт действие, а не произвольную функцию или файловый путь клиента.
type versionAction struct {
	OperationID   string `json:"operationId"`
	ComponentID   string `json:"componentId"`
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
	var id, source string
	if json.Unmarshal(target["componentId"], &id) != nil || json.Unmarshal(target["version"], &source) != nil || id != action.ComponentID || source != action.SourceVersion {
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
	for key, value := range map[string]string{"componentId": id, "version": version, "componentPath": destination} {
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
	prepared.Prompt = "Результат действия Go: подготовлена копия версии в src/app/components/" + destination + ". Изменяй содержимое этой новой версии. Исходную версию " + source + " не изменяй. Не копируй версию повторно и не меняй index.ts/default: публикация выполняется отдельно.\n\n" + prepared.Prompt
	return prepared, updated, nil
}
