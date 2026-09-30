//go:build darwin || linux

// Command dev запускает Go API и Vite вместе и управляет их завершением.
// Makefile сначала собирает manager и dev в один каталог bin.
// Примеры ниже относятся к запуску через make dev на этой машине.
// Для краткости ROOT в комментариях = /Users/evgeniy_gavrilov/Desktop/mitoderm.
// В самих переменных находятся полные пути, а не строка ROOT.
// PID 41001/41002 — условные примеры: ОС назначает новые номера при запуске.
// Это пояснения значений, а не дополнительные записи в лог.
package main

import (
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

// application описывает программу и её рабочий каталог.
type application struct {
	// Например: "Go API" или "Frontend".
	name string
	// Например: ROOT/mitoderm_fr_sr/bin/manager или "npm".
	command string
	// Для Go API: nil; для frontend: ["run", "dev:versions"].
	args []string
	// Рабочая папка процесса: ROOT/mitoderm_fr_sr или ROOT/mitoderm_fr.
	dir string
}

// result передаёт завершение процесса из горутины в основной цикл.
type result struct {
	// Имя завершившегося приложения, например "Frontend".
	name string
	// nil при успешном выходе; например "exit status 7" при коде 7.
	err error
}

// Точка входа после запуска ./bin/dev; ещё ни одно приложение не запущено.
func main() {
	// Путь относительно бинарника не зависит от рабочего каталога терминала.
	// При успехе executable = /Users/evgeniy_gavrilov/Desktop/mitoderm/mitoderm_fr_sr/bin/dev; err = nil.
	// Это путь запущенного бинарника, не исходного main.go. go run даст другой, временный путь.
	executable, err := os.Executable()
	// При успехе условие false: пропускаем обработку ошибки.
	if err != nil {
		// При ошибке выводим её текст в stderr; конкретное сообщение зависит от ОС.
		fmt.Fprintln(os.Stderr, err)
		// Немедленно завершаем программу с кодом 1 (ошибка).
		os.Exit(1)
	}
	// Первый Dir: ROOT/mitoderm_fr_sr/bin; второй Dir: ROOT/mitoderm_fr_sr.
	// Итого serviceDir = /Users/evgeniy_gavrilov/Desktop/mitoderm/mitoderm_fr_sr.
	serviceDir := filepath.Dir(filepath.Dir(executable))
	// Dir(serviceDir) = ROOT; Join добавляет имя соседней папки.
	// Итого frontendDir = /Users/evgeniy_gavrilov/Desktop/mitoderm/mitoderm_fr.
	frontendDir := filepath.Join(filepath.Dir(serviceDir), "mitoderm_fr")
	// Команды заданы здесь напрямую: сервер и npm run dev:versions.
	// apps — список двух описаний; len(apps) = 2. Это пока данные, не процессы.
	apps := []application{
		{
			// apps[0].name = "Go API" — подпись для сообщений.
			name: "Go API",
			// apps[0].command = ROOT/mitoderm_fr_sr/bin/manager.
			command: filepath.Join(serviceDir, "bin", "manager"),
			// apps[0].dir = ROOT/mitoderm_fr_sr; args не указан, поэтому nil.
			dir: serviceDir,
		},
		{
			// apps[1].name = "Frontend".
			name: "Frontend",
			// apps[1].command = "npm"; полный путь к npm будет найден в PATH.
			command: "npm",
			// apps[1].args = ["run", "dev:versions"] → команда npm run dev:versions.
			args: []string{"run", "dev:versions"},
			// apps[1].dir = ROOT/mitoderm_fr; здесь npm ищет package.json.
			dir: frontendDir,
		},
	}
	// Ctrl+C превращается в событие; программа успевает остановить дочерние процессы.
	// signals — пустой канал: len = 0, cap = 1; может хранить один ожидающий сигнал.
	signals := make(chan os.Signal, 1)
	// Подписываем канал на SIGINT (Ctrl+C) и SIGTERM; сейчас он ещё пуст.
	signal.Notify(signals, os.Interrupt, syscall.SIGTERM)
	// Передаём 2 приложения, канал сигналов и grace = 3s.
	// Вызов ждёт завершения связки; после Ctrl+C получим code = 130.
	code := run(apps, signals, 3*time.Second)
	// Прекращаем доставку сигналов в этот канал; сам канал не закрывается.
	signal.Stop(signals)
	// Передаём ОС итоговый код, например 130 после Ctrl+C или 7 при ошибке приложения.
	os.Exit(code)
}

// run запускает приложения параллельно. При ошибке, выходе любого приложения
// или сигнале останавливает всю связку и возвращает код завершения.
// При обычном запуске len(apps) = 2, grace = 3s; signals доступен здесь только для чтения.
func run(apps []application, signals <-chan os.Signal, grace time.Duration) int {
	// Буфер позволяет каждой горутине передать результат, пока идёт остановка.
	// done — пустой канал результатов: len = 0, cap = 2.
	done := make(chan result, len(apps))
	// commands = []; len = 0, cap = 2. Сюда попадут только успешно запущенные команды.
	commands := make([]*exec.Cmd, 0, len(apps))
	// Начальное значение code = 0: пока ошибок нет.
	code := 0
	// Первая итерация: app = описание Go API; вторая: описание Frontend. Индекс игнорируем (_).
	for _, app := range apps {
		// Для Go cmd.Args = [ROOT/mitoderm_fr_sr/bin/manager]; для npm — ["npm", "run", "dev:versions"].
		// Процесс ещё не создан: cmd.Process = nil; ... разворачивает список аргументов.
		cmd := exec.Command(app.command, app.args...)
		// Для Go cmd.Dir = ROOT/mitoderm_fr_sr; для npm cmd.Dir = ROOT/mitoderm_fr.
		cmd.Dir = app.dir
		// Подключаем общий терминал. Env == nil наследует окружение, включая CODEX_BIN.
		// Ввод и оба потока вывода направлены в тот же терминал, что у bin/dev.
		cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
		// Отдельная группа охватывает и потомков npm, в частности Vite.
		// Setpgid = true: при старте создастся отдельная группа с номером, равным PID процесса.
		cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
		// При успехе err = nil, cmd.Process.Pid, например, 41001 для Go или 41002 для npm.
		// При ошибке (нет файла/прав) выполняем блок ниже; Start не ждёт завершения программы.
		if err := cmd.Start(); err != nil {
			// Например: "Frontend: exec: ..." — имя приложения и причина ошибки запуска.
			fmt.Fprintf(os.Stderr, "%s: %v\n", app.name, err)
			// Ошибка запуска: code меняется с 0 на 1.
			code = 1
			// Прекращаем запуск новых приложений; уже запущенные остановим ниже.
			break
		}
		// После Go len(commands) = 1; после npm = 2.
		commands = append(commands, cmd)
		// Создаём горутину ожидания для текущего процесса; основной цикл идёт дальше.
		go func(name string, cmd *exec.Cmd) {
			// Wait вызывается ровно один раз и освобождает ресурсы процесса.
			// Wait блокируется до выхода процесса. Затем отправляем, например, {name: "Frontend", err: nil}.
			// При выходе с кодом 7 err будет *exec.ExitError с текстом "exit status 7".
			done <- result{name, cmd.Wait()}
			// Горутина получает имя и указатель текущей команды: сначала Go API, затем Frontend.
		}(app.name, cmd)
	}
	// При двух успешных стартах remaining = 2 — столько результатов Wait ещё нужно прочитать.
	remaining := len(commands)
	// Обычно true (code = 0, remaining = 2); при ошибке запуска сразу переходим к остановке.
	if code == 0 && remaining > 0 {
		// Ждём первое событие: сигнал пользователя или завершение приложения.
		select {
		// При Ctrl+C sig = os.Interrupt (SIGINT); при внешней остановке может быть SIGTERM.
		case sig := <-signals:
			// Выбран код выхода 130 для Ctrl+C (128 + SIGINT, номер 2).
			code = 130
			// Для Ctrl+C false; для SIGTERM true.
			if sig == syscall.SIGTERM {
				// Для SIGTERM код = 143 (128 + номер 15).
				code = 143
			}
		// Например finished = {name: "Frontend", err: ошибка выхода с кодом 7}.
		case finished := <-done:
			// Один результат уже прочитан: remaining меняется с 2 на 1.
			remaining--
			// Пример сообщения: "Frontend завершился: exit status 7; останавливаем связку".
			fmt.Fprintf(os.Stderr, "%s завершился: %v; останавливаем связку\n", finished.name, finished.err)
			// Если err = nil → code = 0; если exit status 7 → code = 7.
			code = exitCode(finished.err)
		}
	}
	// SIGTERM даёт приложениям возможность завершиться самостоятельно.
	// Просим завершиться обе группы, например 41001 и 41002; уже исчезнувшие игнорируются.
	signalGroups(commands, syscall.SIGTERM)
	// Ждём весь льготный интервал: лидер группы мог завершиться раньше потомков.
	// Затем останавливаем также оставшихся потомков и собираем результаты Wait.
	// Для 2 запущенных процессов true; если не запустился ни один — false.
	if len(commands) > 0 {
		// Ожидаем grace = 3 секунды (в тестах интервал короче).
		<-time.After(grace)
		// Принудительно останавливаем оставшиеся процессы в тех же группах.
		signalGroups(commands, syscall.SIGKILL)
	}
	// После Ctrl+C читаем 2 результата; если один уже прочитан в select — только 1.
	for remaining > 0 {
		<-done      // Ждём одно подтверждение завершения.
		remaining-- // Теперь нужно дождаться на одно меньше.
	}
	// Возвращаем итог, например 130 после Ctrl+C; функция main передаст его в os.Exit.
	return code
}

// signalGroups адресует всю группу отрицательным PID (macOS/Linux).
// commands содержит до 2 команд; sig = SIGTERM (15) или SIGKILL (9).
func signalGroups(commands []*exec.Cmd, sig syscall.Signal) {
	// По очереди берём процессы: например cmd.Process.Pid = 41001, затем 41002.
	for _, cmd := range commands {
		// Например Kill(-41001, SIGTERM): минус означает всю группу, не один процесс.
		// Успех → err = nil; группа исчезла → ESRCH. Выводим только остальные ошибки.
		if err := syscall.Kill(-cmd.Process.Pid, sig); err != nil && !errors.Is(err, syscall.ESRCH) {
			// ESRCH означает, что группа уже завершилась; это ожидаемая ситуация.
			// При ошибке выводим её текст в stderr; конкретное сообщение зависит от ОС.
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
