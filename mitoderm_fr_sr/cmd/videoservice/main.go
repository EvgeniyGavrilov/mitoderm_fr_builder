// Command videoservice runs the independent development video resource API.
// Production storage, metadata DB and processing workers are separate adapters.
package main

import (
	"context"
	"errors"
	"log"
	"mitoderm.local/service/internal/videoassets"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"
)

func main() {
	directory, token := os.Getenv("VIDEO_DATA_DIR"), os.Getenv("VIDEO_SERVICE_TOKEN")
	if directory == "" || len(token) < 24 {
		log.Fatal("set VIDEO_DATA_DIR outside the frontend and VIDEO_SERVICE_TOKEN (at least 24 characters)")
	}
	if provider := os.Getenv("VIDEO_STORAGE_PROVIDER"); provider != "" && provider != "local" {
		log.Fatal("only the local adapter is implemented; configure cloud storage after installing its adapter")
	}
	objects, err := videoassets.NewLocalObjects(filepath.Join(directory, "objects"))
	if err != nil {
		log.Fatal(err)
	}
	defer objects.Close()
	catalog, err := videoassets.NewLocalCatalog(filepath.Join(directory, "catalog"))
	if err != nil {
		log.Fatal(err)
	}
	defer catalog.Close()
	address := os.Getenv("VIDEO_LISTEN_ADDR")
	if address == "" {
		address = "127.0.0.1:8091"
	}
	server := &http.Server{Addr: address, Handler: videoassets.NewHandler(&videoassets.Service{Objects: objects, Catalog: catalog, MaxBytes: 1024 * 1024 * 1024}, token), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Minute, WriteTimeout: 10 * time.Minute, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 16 * 1024}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	failed := make(chan error, 1)
	go func() { failed <- server.ListenAndServe() }()
	log.Printf("Video resource service listening on %s (local development adapters)", address)
	select {
	case <-ctx.Done():
	case err = <-failed:
		if !errors.Is(err, http.ErrServerClosed) {
			log.Printf("video server stopped: %v", err)
		}
	}
	shutdown, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if err = server.Shutdown(shutdown); err != nil {
		_ = server.Close()
	}
}
