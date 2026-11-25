// Command contextworkspace runs the independent internal Markdown context API.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log"
	"mitoderm.local/service/internal/contextworkspace"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func main() {
	defaultRoot := os.Getenv("MITODERM_APP_ROOT")
	if defaultRoot == "" {
		defaultRoot = ".."
	}
	defaultAddress := os.Getenv("CONTEXT_WORKSPACE_LISTEN_ADDR")
	if defaultAddress == "" {
		defaultAddress = "127.0.0.1:8092"
	}
	root := flag.String("root", defaultRoot, "application repository root")
	address := flag.String("listen", defaultAddress, "loopback listen address")
	flag.Parse()
	if err := validateListenAddress(*address); err != nil {
		log.Fatal(err)
	}
	catalog, err := contextworkspace.NewCatalog(*root)
	if err != nil {
		log.Fatal(err)
	}
	handler, err := contextworkspace.NewHandler(catalog, os.Getenv("CONTEXT_WORKSPACE_TOKEN"))
	if err != nil {
		log.Fatal(err)
	}
	server := &http.Server{
		Addr: *address, Handler: handler, ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout: 15 * time.Second, WriteTimeout: 30 * time.Second,
		IdleTimeout: 60 * time.Second, MaxHeaderBytes: 16 * 1024,
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	failed := make(chan error, 1)
	go func() { failed <- server.ListenAndServe() }()
	log.Printf("Context Workspace listening on %s", *address)
	select {
	case <-ctx.Done():
	case err = <-failed:
		if !errors.Is(err, http.ErrServerClosed) {
			log.Printf("context workspace stopped: %v", err)
		}
	}
	shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err = server.Shutdown(shutdown); err != nil {
		_ = server.Close()
	}
}

func validateListenAddress(address string) error {
	host, port, err := net.SplitHostPort(address)
	if err != nil || port == "" {
		return fmt.Errorf("invalid context workspace listen address")
	}
	if host != "localhost" {
		ip := net.ParseIP(host)
		if ip == nil || !ip.IsLoopback() {
			return fmt.Errorf("context workspace must listen on loopback")
		}
	}
	return nil
}
