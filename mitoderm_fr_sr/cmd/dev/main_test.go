//go:build darwin || linux

package main

import (
	"os"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
	"testing"
	"time"
)

func TestApplicationSetScopesInternalToken(t *testing.T) {
	const token = "one-run-internal-token-1234"
	apps, err := applicationSet("/repo/mitoderm_fr_sr", "/repo/mitoderm_fr", token, func(string) string { return "" })
	if err != nil {
		t.Fatal(err)
	}
	if len(apps) != 4 {
		t.Fatalf("applications = %d", len(apps))
	}
	if !slices.Contains(apps[0].env, "CONTEXT_WORKSPACE_TOKEN="+token) || !slices.Contains(apps[0].env, "CONTEXT_WORKSPACE_URL=http://127.0.0.1:8092") {
		t.Fatalf("gateway context environment: %+v", apps[0].env)
	}
	if !slices.Contains(apps[0].env, "FIGMA_TRANSFER_TOKEN="+token) || !slices.Contains(apps[0].env, "FIGMA_TRANSFER_URL=http://127.0.0.1:8093") {
		t.Fatalf("gateway Figma transfer environment: %+v", apps[0].env)
	}
	if !slices.Contains(apps[1].env, "CONTEXT_WORKSPACE_TOKEN="+token) || !slices.Contains(apps[1].env, "MITODERM_APP_ROOT=/repo") || !slices.Contains(apps[1].env, "CONTEXT_WORKSPACE_LISTEN_ADDR=127.0.0.1:8092") {
		t.Fatalf("context environment: %+v", apps[1].env)
	}
	if !slices.Contains(apps[2].env, "FIGMA_TRANSFER_TOKEN="+token) || !slices.Contains(apps[2].env, "FIGMA_TRANSFER_LISTEN_ADDR=127.0.0.1:8093") || !slices.Contains(apps[2].env, "FIGMA_TRANSFER_DATA_DIR=/repo/agent-data/figma-transfer") || !slices.Contains(apps[2].env, "MITODERM_FRONTEND_DIR=/repo/mitoderm_fr") {
		t.Fatalf("Figma transfer environment: %+v", apps[2].env)
	}
	if !slices.Contains(apps[3].env, "MITODERM_GATEWAY_URL=http://127.0.0.1:8080") {
		t.Fatalf("frontend proxy environment: %+v", apps[3].env)
	}
	inherited := []string{"PATH=/usr/bin:/bin", "CODEX_BIN=/local/codex", "CONTEXT_WORKSPACE_TOKEN=old-context", "FIGMA_TRANSFER_TOKEN=old-transfer"}
	for index, app := range apps {
		env := applicationEnvironment(inherited, app.env)
		for _, entry := range env {
			key, value, _ := strings.Cut(entry, "=")
			if key == "CONTEXT_WORKSPACE_TOKEN" || key == "FIGMA_TRANSFER_TOKEN" {
				if index == 3 || value != token || (index == 1 && key != "CONTEXT_WORKSPACE_TOKEN") || (index == 2 && key != "FIGMA_TRANSFER_TOKEN") {
					t.Fatalf("%s received an unexpected internal credential", app.name)
				}
			}
		}
		if !slices.Contains(env, "PATH=/usr/bin:/bin") || !slices.Contains(env, "CODEX_BIN=/local/codex") {
			t.Fatalf("%s lost its runtime environment", app.name)
		}
	}
}

func TestApplicationSetCustomPorts(t *testing.T) {
	values := map[string]string{"PORT": "18080", "CONTEXT_PORT": "18092", "FIGMA_TRANSFER_PORT": "18093"}
	apps, err := applicationSet("/repo/service", "/repo/frontend", "test-token", func(key string) string { return values[key] })
	if err != nil {
		t.Fatal(err)
	}
	for index, entries := range map[int][]string{
		0: {"PORT=18080", "CONTEXT_WORKSPACE_URL=http://127.0.0.1:18092", "FIGMA_TRANSFER_URL=http://127.0.0.1:18093"},
		1: {"CONTEXT_WORKSPACE_LISTEN_ADDR=127.0.0.1:18092"},
		2: {"FIGMA_TRANSFER_LISTEN_ADDR=127.0.0.1:18093"},
		3: {"MITODERM_GATEWAY_URL=http://127.0.0.1:18080"},
	} {
		for _, entry := range entries {
			if !slices.Contains(apps[index].env, entry) {
				t.Errorf("%s missing %s", apps[index].name, entry)
			}
		}
	}
	for _, port := range []string{"0", "-1", "65536", "host:8080", "8092", "08092"} {
		_, err := applicationSet("/repo/service", "/repo/frontend", "test-token", func(key string) string {
			if key == "PORT" {
				return port
			}
			return ""
		})
		if err == nil {
			t.Errorf("accepted invalid or duplicate port %q", port)
		}
	}
}

// Проверяем остановку процессов и передачу окружения без запуска API и Vite.
func TestRunInterrupt(t *testing.T) {
	dir := t.TempDir()
	marker := filepath.Join(dir, "started")
	t.Setenv("CODEX_BIN", "/local path/codex")
	signals := make(chan os.Signal, 1)
	done := make(chan int, 1)
	go func() {
		apps := []application{{name: "fake", command: "/bin/sh", args: []string{"-c", `printf '%s' "$CODEX_BIN" > "$1"; exec sleep 30`, "sh", marker}, dir: dir}}
		done <- run(apps, signals, 20*time.Millisecond)
	}()
	defer func() { signals <- syscall.SIGTERM }()
	deadline := time.After(5 * time.Second)
	for {
		data, _ := os.ReadFile(marker)
		if string(data) == "/local path/codex" {
			break
		}
		select {
		case <-deadline:
			t.Fatal("process did not start with CODEX_BIN")
		case <-time.After(10 * time.Millisecond):
		}
	}
	signals <- os.Interrupt
	select {
	case code := <-done:
		if code != 130 {
			t.Fatalf("code = %d", code)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("launcher did not stop")
	}
}

// Ошибка одного приложения должна завершать связку, сохраняя код ошибки.
func TestRunFailure(t *testing.T) {
	for _, test := range []struct {
		name, command string
		args          []string
		want          int
	}{
		{"exit", "/bin/sh", []string{"-c", "exit 7"}, 7},
		{"missing", "/does-not-exist/mitoderm", nil, 1},
	} {
		t.Run(test.name, func(t *testing.T) {
			apps := []application{
				{name: "waiting", command: "/bin/sleep", args: []string{"30"}, dir: t.TempDir()},
				{name: test.name, command: test.command, args: test.args, dir: t.TempDir()},
			}
			if code := run(apps, make(chan os.Signal), 20*time.Millisecond); code != test.want {
				t.Fatalf("code = %d, want %d", code, test.want)
			}
		})
	}
}
