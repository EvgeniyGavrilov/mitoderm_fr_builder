// Command figmatransfer runs the independent Figma Make component transfer service.
package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"mitoderm.local/service/internal/figmatransfer"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

type config struct {
	address     string
	dataDir     string
	frontendDir string
	token       string
}

func loadConfig(getenv func(string) string) (config, error) {
	cfg := config{
		address: getenv("FIGMA_TRANSFER_LISTEN_ADDR"), dataDir: getenv("FIGMA_TRANSFER_DATA_DIR"),
		frontendDir: getenv("MITODERM_FRONTEND_DIR"), token: getenv("FIGMA_TRANSFER_TOKEN"),
	}
	if cfg.address == "" {
		cfg.address = "127.0.0.1:8093"
	}
	if cfg.dataDir == "" || cfg.frontendDir == "" || len(cfg.token) < 24 {
		return config{}, fmt.Errorf("set FIGMA_TRANSFER_DATA_DIR, MITODERM_FRONTEND_DIR and FIGMA_TRANSFER_TOKEN (at least 24 characters)")
	}
	host, port, err := net.SplitHostPort(cfg.address)
	if err != nil || port == "" {
		return config{}, fmt.Errorf("invalid Figma transfer listen address")
	}
	if host != "localhost" {
		ip := net.ParseIP(host)
		if ip == nil || !ip.IsLoopback() {
			return config{}, fmt.Errorf("Figma transfer service must listen on loopback")
		}
	}
	return cfg, nil
}

func run(ctx context.Context, cfg config) error {
	service, err := figmatransfer.NewService(cfg.dataDir, cfg.frontendDir)
	if err != nil {
		return err
	}
	handler, err := figmatransfer.NewHandler(service, cfg.token)
	if err != nil {
		return err
	}
	listener, err := net.Listen("tcp", cfg.address)
	if err != nil {
		return err
	}
	log.Printf("Figma Transfer listening on %s", listener.Addr())
	return serve(ctx, listener, handler)
}

func serve(ctx context.Context, listener net.Listener, handler http.Handler) error {
	server := &http.Server{
		Handler: handler, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 2 * time.Minute,
		WriteTimeout: 3 * time.Minute, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 16 * 1024,
	}
	failed := make(chan error, 1)
	go func() { failed <- server.Serve(listener) }()
	select {
	case <-ctx.Done():
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := server.Shutdown(shutdownCtx); err != nil {
			_ = server.Close()
			return err
		}
		err := <-failed
		if err == nil || errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return err
	case err := <-failed:
		if err == nil || errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return err
	}
}

func main() {
	cfg, err := loadConfig(os.Getenv)
	if err != nil {
		log.Fatal(err)
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx, cfg); err != nil {
		log.Fatal(err)
	}
}
