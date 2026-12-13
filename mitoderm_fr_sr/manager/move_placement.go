package main

import (
	"mitoderm.local/service/internal/auth"
	"mitoderm.local/service/internal/componentbuilder"
	"net/http"
)

func registerMovePlacement(mux *http.ServeMux, builder *componentbuilder.Handler, authorization *auth.Service) {
	mux.Handle("/api/components/placements/move", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(builder.MovePlacementHTTP))))
}
