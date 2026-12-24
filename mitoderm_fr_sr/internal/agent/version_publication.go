package agent

import (
	"encoding/json"
	"mitoderm.local/service/internal/componentbuilder"
	"mitoderm.local/service/internal/promptcontext"
	"mitoderm.local/service/internal/routing"
)

// versionPublication связывает готовящуюся версию с запросом, а не с глобальным default.
type routeOwner struct {
	RouteID string `json:"routeId"`
}

type versionPublication struct {
	Prompt        string                            `json:"-"`
	Files         []promptcontext.File              `json:"-"`
	Kind          string                            `json:"kind,omitempty"`
	EntityID      string                            `json:"entityId,omitempty"`
	RouteOwner    *routeOwner                       `json:"routeOwner,omitempty"`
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
	if pending == nil {
		return
	}
	// Остановка не отменяет подготовленную копию и накопленную задачу.
	s.draftVersion = pending
	s.state.PreparedVersion = pending
	if status != "completed" || failed {
		return
	}
	publish := func() error {
		if pending.Kind == "page" {
			return s.publishPage(pending.EntityID, pending.SourceVersion, pending.Version)
		}
		return s.publishVersion(pending.ComponentID, pending.Version)
	}
	if err := publish(); err != nil {
		s.state.Error = "Не удалось опубликовать версию: " + err.Error()
		return
	}
	if pending.Kind == "page" && pending.RouteOwner != nil {
		if err := routing.ActivatePageVersion(s.workspace, pending.RouteOwner.RouteID, pending.EntityID, pending.SourceVersion, pending.Version); err != nil {
			s.state.Error = "Страница готова, но маршрут не переключён: " + err.Error()
			return
		}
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
	var context map[string]json.RawMessage
	if json.Unmarshal(pending.Context, &context) == nil && context != nil {
		delete(context, "preparedVersion")
		pending.Context, _ = json.Marshal(context)
	}
	s.draftVersion = nil
	s.state.PreparedVersion = nil
	s.state.PublishedVersion = pending
	s.state.Context = pending.Context
}
