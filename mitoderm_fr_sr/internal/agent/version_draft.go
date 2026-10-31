package agent

import (
	"context"
	"encoding/json"
	"fmt"
	"mitoderm.local/service/internal/promptcontext"
)

type draftContext struct {
	PreparedVersion *struct {
		OperationID string `json:"operationId"`
	} `json:"preparedVersion"`
	Kind        string `json:"kind"`
	ComponentID string `json:"componentId"`
	EntityID    string `json:"entityId"`
	Version     string `json:"version"`
	Owner       *struct {
		SourceFile string `json:"sourceFile"`
		BlockKey   string `json:"blockKey"`
	} `json:"owner"`
	RouteOwner *routeOwner `json:"routeOwner"`
}

// Продолжение привязано к тому же владельцу и месту вставки, а не только к имени компонента.
func matchesDraft(raw json.RawMessage, draft *versionPublication) bool {
	if draft == nil {
		return false
	}
	var current, original draftContext
	if json.Unmarshal(raw, &current) != nil || json.Unmarshal(draft.Context, &original) != nil {
		return false
	}
	if current.PreparedVersion != nil && current.PreparedVersion.OperationID != draft.OperationID {
		return false
	}
	if (current.Kind == "page") != (original.Kind == "page") || current.ComponentID != original.ComponentID || current.EntityID != original.EntityID {
		return false
	}
	if current.Version != draft.Version && current.Version != draft.SourceVersion {
		return false
	}
	if (current.Owner == nil) != (original.Owner == nil) || (current.RouteOwner == nil) != (original.RouteOwner == nil) {
		return false
	}
	if current.Owner != nil && *current.Owner != *original.Owner {
		return false
	}
	return current.RouteOwner == nil || current.RouteOwner.RouteID == original.RouteOwner.RouteID
}

// Исходная задача и её файлы остаются в запросе. Копирование при продолжении не запускается.
func prepareDraftContinuation(ctx context.Context, text string, raw json.RawMessage, draft *versionPublication, resolve func(context.Context, string) (promptcontext.Prepared, error)) (promptcontext.Prepared, json.RawMessage, error) {
	if !matchesDraft(raw, draft) {
		return promptcontext.Prepared{}, nil, fmt.Errorf("context does not match prepared version")
	}
	var saved, incoming map[string]json.RawMessage
	if err := json.Unmarshal(draft.Context, &saved); err != nil {
		return promptcontext.Prepared{}, nil, err
	}
	if err := json.Unmarshal(raw, &incoming); err != nil {
		return promptcontext.Prepared{}, nil, err
	}
	// Новые требования дополняют контекст остановленной задачи, не удаляя прежние.
	var prompts, additional []string
	_ = json.Unmarshal(saved["prompts"], &prompts)
	_ = json.Unmarshal(incoming["prompts"], &additional)
	seen := map[string]bool{}
	combined := []string{}
	for _, p := range append(prompts, additional...) {
		if !seen[p] {
			seen[p] = true
			combined = append(combined, p)
		}
	}
	saved["prompts"], _ = json.Marshal(combined)
	updated, err := json.Marshal(saved)
	if err != nil {
		return promptcontext.Prepared{}, nil, err
	}
	prepared, err := resolve(ctx, text)
	if err != nil {
		return promptcontext.Prepared{}, nil, err
	}
	prepared.Prompt = draft.Prompt + "\n\nДополнение к остановленной задаче. Продолжай работу в той же подготовленной версии " + draft.Version + ", исходную версию " + draft.SourceVersion + " не изменяй:\n" + prepared.Prompt
	files := []promptcontext.File{}
	seenFiles := map[promptcontext.File]bool{}
	for _, file := range append(append([]promptcontext.File{}, draft.Files...), prepared.Files...) {
		if !seenFiles[file] {
			seenFiles[file] = true
			files = append(files, file)
		}
	}
	prepared.Files = files
	return prepared, updated, nil
}
