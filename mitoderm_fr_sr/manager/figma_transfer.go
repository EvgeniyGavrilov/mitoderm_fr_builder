package main

import (
	"mitoderm.local/service/internal/gateway"
	"net/http"
	"os"
)

func newFigmaTransferProxy() (http.Handler, error) {
	target := os.Getenv("FIGMA_TRANSFER_URL")
	if target == "" {
		return http.HandlerFunc(gateway.ServiceUnavailable), nil
	}
	return gateway.NewServiceProxy("/api/figma-transfer", target, os.Getenv("FIGMA_TRANSFER_TOKEN"))
}
