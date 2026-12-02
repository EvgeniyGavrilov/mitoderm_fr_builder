package main

import (
	"net/http"

	"mitoderm.local/service/internal/auth"
	"mitoderm.local/service/internal/componentareas"
)

// Both contracts use exactly the same local-editor gate; raw handlers never mount publicly.
func registerComponentAreas(mux *http.ServeMux, workspace string, authorization *auth.Service) {
	handler := componentareas.NewHandler(workspace)
	mux.Handle("/api/components/areas", localAgentOnly(authorization.RequireEditor(handler)))
	mux.Handle("/api/components/link-areas", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(handler.Layer))))
}
