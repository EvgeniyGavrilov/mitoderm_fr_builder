//go:build darwin || linux

package main

import (
	"os"
	"path/filepath"
	"syscall"
	"testing"
	"time"
)

// Проверяем остановку пары процессов и передачу окружения без запуска API и Vite.
func TestRunInterrupt(t *testing.T) {
	dir := t.TempDir()
	marker := filepath.Join(dir, "started")
	t.Setenv("CODEX_BIN", "/local path/codex")
	signals := make(chan os.Signal, 1)
	done := make(chan int, 1)
	go func() {
		done <- run([]application{{"fake", "/bin/sh", []string{"-c", `printf '%s' "$CODEX_BIN" > "$1"; exec sleep 30`, "sh", marker}, dir}}, signals, 20*time.Millisecond)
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
				{"waiting", "/bin/sleep", []string{"30"}, t.TempDir()},
				{test.name, test.command, test.args, t.TempDir()},
			}
			if code := run(apps, make(chan os.Signal), 20*time.Millisecond); code != test.want {
				t.Fatalf("code = %d, want %d", code, test.want)
			}
		})
	}
}
