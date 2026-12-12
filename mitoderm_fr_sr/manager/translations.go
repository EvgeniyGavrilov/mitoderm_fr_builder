package main

import (
	"net/http"

	"mitoderm.local/service/internal/auth"
	"mitoderm.local/service/internal/translationoverrides"
)

func registerTranslationOverrides(mux *http.ServeMux, workspace string, authorization *auth.Service) {
	mux.Handle("/api/translations", localAgentOnly(authorization.RequireEditor(translationoverrides.NewHandler(workspace))))
}
