package agent

import (
	"encoding/json"
	"mitoderm.local/service/internal/componentbuilder"
)

// versionPublication связывает готовящуюся версию с запросом, а не с глобальным default.
type versionPublication struct {
	SourceVersion string                            `json:"-"`
	Placement     *componentbuilder.PlacementTarget `json:"placement,omitempty"`
	OperationID   string                            `json:"operationId"`
	ComponentID   string                            `json:"componentId"`
	Version       string                            `json:"version"`
	Context       json.RawMessage                   `json:"context"`
}

// Вызывается под mu только после завершения соответствующего turn.
// Неуспешная генерация оставляет копию для восстановления, но не подключает её к React.
func (s *Service) completeVersion(status string, failed bool) {
	pending := s.pendingVersion
	s.pendingVersion = nil
	if pending == nil || status != "completed" || failed {
		return
	}
	if err := s.publishVersion(pending.ComponentID, pending.Version); err != nil {
		s.state.Error = "Не удалось опубликовать версию: " + err.Error()
		return
	}
	if pending.Placement != nil {
		if err := componentbuilder.ActivatePlacement(s.workspace, *pending.Placement, pending.ComponentID, pending.SourceVersion, pending.Version); err != nil {
			s.state.Error = "Версия готова, но блок не переключён: " + err.Error()
			return
		}
		// Следующая генерация должна сравнивать блок уже с новой сохранённой версией.
		var context map[string]json.RawMessage
		if json.Unmarshal(pending.Context, &context) == nil && context != nil {
			owner := *pending.Placement
			owner.ExpectedVersion = &pending.Version
			context["owner"], _ = json.Marshal(owner)
			pending.Context, _ = json.Marshal(context)
		}
	}
	s.state.PublishedVersion = pending
}
