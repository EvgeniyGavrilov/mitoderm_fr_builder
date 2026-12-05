package main

import (
	"net/http"

	"mitoderm.local/service/internal/auth"
	"mitoderm.local/service/internal/componentbuilder"
)

func registerSceneNavTarget(mux *http.ServeMux, builder *componentbuilder.Handler, authorization *auth.Service) {
	mux.Handle("/api/components/placements/scene-nav-target", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(builder.SceneNavTargetHTTP))))
}
