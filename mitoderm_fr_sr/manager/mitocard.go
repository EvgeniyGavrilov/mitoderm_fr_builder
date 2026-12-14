package main

import (
	"mitoderm.local/service/internal/mitocard"
	"net/http"
)

func registerMitoCard(mux *http.ServeMux) {
	mux.Handle("/api/mitocard/application", localAgentOnly(requiredJSON(mitocard.NewHandlerFromEnv())))
}
