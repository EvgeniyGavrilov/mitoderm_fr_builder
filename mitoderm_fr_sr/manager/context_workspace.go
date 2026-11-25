package main

import (
	"mitoderm.local/service/internal/gateway"
	"net/http"
	"os"
)

func newContextWorkspaceProxy() (http.Handler, error) {
	target := os.Getenv("CONTEXT_WORKSPACE_URL")
	if target == "" {
		return http.HandlerFunc(gateway.ServiceUnavailable), nil
	}
	return gateway.NewServiceProxy("/api/context-workspace", target, os.Getenv("CONTEXT_WORKSPACE_TOKEN"))
}
