//go:build darwin || linux

// Command dev запускает Go Gateway, Context Workspace и Vite вместе и управляет их завершением.
// Makefile сначала собирает manager, contextworkspace и dev в один каталог bin.
// Примеры ниже относятся к запуску через make dev на этой машине.
// Для краткости ROOT в комментариях = /Users/evgeniy_gavrilov/Desktop/mitoderm.
// В самих переменных находятся полные пути, а не строка ROOT.
// PID 41001/41002 — условные примеры: ОС назначает новые номера при запуске.
// Это пояснения значений, а не дополнительные записи в лог.
package main

import (
	// Генерация внутреннего токена на один запуск связки.
	"crypto/rand"
	// Проверка типа и причины ошибки: errors.As, errors.Is.
	"errors"
	// Вывод сообщений в терминал.
	"fmt"
	// Путь бинарника, терминал, завершение программы.
	"os"
	// Создание и запуск внешних процессов.
	"os/exec"
	// Получение сигналов ОС через канал.
	"os/signal"
	// Составление путей и получение родительского каталога.
	"path/filepath"
	// Сигналы и группы процессов macOS/Linux.
	"syscall"
	// Интервал ожидания: 3 секунды.
	"time"
)

// application описывает программу, её рабочий каталог и отдельные переменные окружения.
type application struct {
	name    string
	command string
	args    []string
	dir     string
	env     []string
}

// result передаёт завершение процесса из горутины в основной цикл.
type result struct {
	name string
	err  error
}

func applicationSet(serviceDir, frontendDir, token string) []application {
	const address = "127.0.0.1:8092"
	return []application{
		{
			name: "Go Gateway", command: filepath.Join(serviceDir, "bin", "manager"), dir: serviceDir,
			env: []string{"CONTEXT_WORKSPACE_URL=http://" + address, "CONTEXT_WORKSPACE_TOKEN=" + token},
		},
		{
			name: "Context Workspace", command: filepath.Join(serviceDir, "bin", "contextworkspace"), dir: serviceDir,
			env: []string{
				"CONTEXT_WORKSPACE_LISTEN_ADDR=" + address,
				"CONTEXT_WORKSPACE_TOKEN=" + token,
				"MITODERM_APP_ROOT=" + filepath.Dir(serviceDir),
			},
		},
		{
			name: "Frontend", command: "npm", args: []string{"run", "dev:versions"}, dir: frontendDir,
		},
	}
}

// Точка входа после запуска ./bin/dev; ещё ни одно приложение не запущено.
func main() {
	executable, err := os.Executable()
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	serviceDir := filepath.Dir(filepath.Dir(executable))
	frontendDir := filepath.Join(filepath.Dir(serviceDir), "mitoderm_fr")
	apps := applicationSet(serviceDir, frontendDir, rand.Text())
	// Ctrl+C превращается в событие; программа успевает остановить дочерние процессы.
	signals := make(chan os.Signal, 1)
	signal.Notify(signals, os.Interrupt, syscall.SIGTERM)
	code := run(apps, signals, 3*time.Second)
	signal.Stop(signals)
	os.Exit(code)
}

// run запускает приложения параллельно и останавливает всю связку при ошибке или сигнале.
func run(apps []application, signals <-chan os.Signal, grace time.Duration) int {
	done := make(chan result, len(apps))
	commands := make([]*exec.Cmd, 0, len(apps))
	code := 0
	for _, app := range apps {
		cmd := exec.Command(app.command, app.args...)
		cmd.Dir = app.dir
		// Последнее значение ключа имеет приоритет: случайный token перекрывает старое окружение.
		cmd.Env = append(os.Environ(), app.env...)
		cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
		cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
		if err := cmd.Start(); err != nil {
			fmt.Fprintf(os.Stderr, "%s: %v\n", app.name, err)
			code = 1
			break
		}
		commands = append(commands, cmd)
		go func(name string, cmd *exec.Cmd) {
			done <- result{name, cmd.Wait()}
		}(app.name, cmd)
	}
	remaining := len(commands)
	if code == 0 && remaining > 0 {
		select {
		case sig := <-signals:
			code = 130
			if sig == syscall.SIGTERM {
				code = 143
			}
		case finished := <-done:
			remaining--
			fmt.Fprintf(os.Stderr, "%s завершился: %v; останавливаем связку\n", finished.name, finished.err)
			code = exitCode(finished.err)
		}
	}
	signalGroups(commands, syscall.SIGTERM)
	if len(commands) > 0 {
		<-time.After(grace)
		signalGroups(commands, syscall.SIGKILL)
	}
	for remaining > 0 {
		<-done
		remaining--
	}
	return code
}

// signalGroups адресует всю группу отрицательным PID (macOS/Linux).
func signalGroups(commands []*exec.Cmd, sig syscall.Signal) {
	for _, cmd := range commands {
		if err := syscall.Kill(-cmd.Process.Pid, sig); err != nil && !errors.Is(err, syscall.ESRCH) {
			fmt.Fprintln(os.Stderr, err)
		}
	}
}

// exitCode сохраняет код приложения; завершение сигналом считается ошибкой.
// Примеры входа: nil, *exec.ExitError с кодом 7 или другая ошибка.
func exitCode(err error) int {
	// Для нормального выхода true; для ошибки false.
	if err == nil {
		// Нормальный выход приложения → код 0.
		return 0
	}
	// Пока exit = nil; это указатель для извлечения ошибки завершения процесса.
	var exit *exec.ExitError
	// Если err содержит *exec.ExitError, As запишет его в exit.
	// Обычный код 7 подходит; при завершении сигналом ExitCode() = -1 — условие false.
	if errors.As(err, &exit) && exit.ExitCode() >= 0 {
		// Например возвращаем 7, сохраняя код дочернего приложения.
		return exit.ExitCode()
	}
	// Для завершения сигналом или другой ошибки возвращаем общий код ошибки 1.
	return 1
}
