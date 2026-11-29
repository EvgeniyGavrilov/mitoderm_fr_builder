package main

import (
	"context"
	"net"
	"net/http"
	"path/filepath"
	"testing"
	"time"

	"mitoderm.local/service/internal/figmatransfer"
)

const testToken = "figma-transfer-token-1234"

func validEnvironment(t *testing.T) map[string]string {
	return map[string]string{
		"FIGMA_TRANSFER_DATA_DIR": filepath.Join(t.TempDir(), "data"),
		"MITODERM_FRONTEND_DIR":   t.TempDir(),
		"FIGMA_TRANSFER_TOKEN":    testToken,
	}
}

func TestLoadConfig(t *testing.T) {
	environment := validEnvironment(t)
	config, err := loadConfig(func(key string) string { return environment[key] })
	if err != nil {
		t.Fatal(err)
	}
	if config.address != "127.0.0.1:8093" || config.dataDir != environment["FIGMA_TRANSFER_DATA_DIR"] || config.frontendDir != environment["MITODERM_FRONTEND_DIR"] {
		t.Fatalf("unexpected config: %+v", config)
	}
	for _, test := range []struct{ name, key, value string }{
		{"missing data", "FIGMA_TRANSFER_DATA_DIR", ""},
		{"missing frontend", "MITODERM_FRONTEND_DIR", ""},
		{"short token", "FIGMA_TRANSFER_TOKEN", "short"},
		{"non-loopback", "FIGMA_TRANSFER_LISTEN_ADDR", "0.0.0.0:8093"},
		{"missing port", "FIGMA_TRANSFER_LISTEN_ADDR", "localhost"},
	} {
		t.Run(test.name, func(t *testing.T) {
			environment := validEnvironment(t)
			environment[test.key] = test.value
			if _, err := loadConfig(func(key string) string { return environment[key] }); err == nil {
				t.Fatal("invalid environment was accepted")
			}
		})
	}
}

func TestServeHealthAndShutdown(t *testing.T) {
	environment := validEnvironment(t)
	config, err := loadConfig(func(key string) string { return environment[key] })
	if err != nil {
		t.Fatal(err)
	}
	service, err := figmatransfer.NewService(config.dataDir, config.frontendDir)
	if err != nil {
		t.Fatal(err)
	}
	handler, err := figmatransfer.NewHandler(service, config.token)
	if err != nil {
		t.Fatal(err)
	}
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() { done <- serve(ctx, listener, handler) }()
	response, err := http.Get("http://" + listener.Addr().String() + "/healthz")
	if err != nil {
		t.Fatal(err)
	}
	_ = response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("health status: %d", response.StatusCode)
	}
	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("server did not stop")
	}
	if _, err := http.Get("http://" + listener.Addr().String() + "/healthz"); err == nil {
		t.Fatal("listener remained open after shutdown")
	}
}
