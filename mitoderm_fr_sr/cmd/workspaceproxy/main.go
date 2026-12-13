package main

import (
	"log"
	"mitoderm.local/service/internal/workspaceproxy"
	"net/http"
	"os"
	"time"
)

func main() {
	handler, err := workspaceproxy.New(workspaceproxy.Config{Upstream: "http://127.0.0.1:5173", PublicOrigin: os.Getenv("WORKSPACE_PUBLIC_ORIGIN"), AccessHash: os.Getenv("WORKSPACE_ACCESS_HASH"), OriginHash: os.Getenv("WORKSPACE_ORIGIN_HASH")})
	if err != nil {
		log.Fatal(err)
	}
	server := &http.Server{Addr: ":8088", Handler: handler, ReadHeaderTimeout: 10 * time.Second, IdleTimeout: 120 * time.Second}
	log.Fatal(server.ListenAndServe())
}
