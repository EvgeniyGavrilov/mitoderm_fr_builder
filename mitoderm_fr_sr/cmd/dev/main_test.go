//go:build darwin || linux

package main

import (
	"os"
	"path/filepath"
	"slices"
	"syscall"
	"testing"
	"time"
)

func TestApplicationSetScopesInternalToken(t *testing.T) {
	const token = "one-run-internal-token-1234"
	apps := applicationSet("/repo/mitoderm_fr_sr", "/repo/mitoderm_fr", token)
	if len(apps) != 3 {
		t.Fatalf("applications = %d", len(apps))
	}
	if !slices.Contains(apps[0].env, "CONTEXT_WORKSPACE_TOKEN="+token) || !slices.Contains(apps[0].env, "CONTEXT_WORKSPACE_URL=http://127.0.0.1:8092") {
		t.Fatalf("gateway environment: %+v", apps[0].env)
	}
	if !slices.Contains(apps[1].env, "CONTEXT_WORKSPACE_TOKEN="+token) || !slices.Contains(apps[1].env, "MITODERM_APP_ROOT=/repo") || !slices.Contains(apps[1].env, "CONTEXT_WORKSPACE_LISTEN_ADDR=127.0.0.1:8092") {
		t.Fatalf("context environment: %+v", apps[1].env)
	}
	if len(apps[2].env) != 0 {
		t.Fatalf("frontend received internal overrides: %+v", apps[2].env)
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
