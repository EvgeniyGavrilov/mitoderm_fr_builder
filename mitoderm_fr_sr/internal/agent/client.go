package agent

// Начинает список импортов. Импорты дают доступ к пакетам, но не запускают Codex.
import (
	// Импорт: Буферизированное чтение JSONL по строкам.
	"bufio"
	// Импорт: Контексты отмены и ограничения времени ожидания.
	"context"
	// Импорт: Разбор и формирование JSON для HTTP и Codex.
	"encoding/json"
	// Импорт: Создание ошибок и проверка цепочки ошибок.
	"errors"
	// Импорт: Форматирование строк и сообщений об ошибках.
	"fmt"
	// Импорт: Интерфейсы чтения/записи и pipe.
	"io"
	// Импорт: Файлы, окружение, stdin/stdout, системные сигналы.
	"os"
	// Импорт: Запуск внешнего процесса Codex или Git.
	"os/exec"
	// Импорт: Mutex для защиты совместно используемого состояния.
	"strings"
	"sync"
)

// packet — сообщение JSON-RPC: запрос, ответ или уведомление. RawMessage сохраняет исходный тип id (число или строку).
type packet struct {
	// Идентификатор сообщения/запроса; используется для сопоставления, а не как текст пользователя. Тег json определяет имя поля в JSON, а не в Go.
	ID json.RawMessage `json:"id,omitempty"`
	// Имя метода JSON-RPC или события Codex. Тег json определяет имя поля в JSON, а не в Go.
	Method string `json:"method,omitempty"`
	// Параметры протокольного сообщения в виде исходного JSON. Тег json определяет имя поля в JSON, а не в Go.
	Params json.RawMessage `json:"params,omitempty"`
	// Результат ответа RPC в виде исходного JSON. Тег json определяет имя поля в JSON, а не в Go.
	Result json.RawMessage `json:"result,omitempty"`
	// Ошибка: указатель допускает отсутствие ошибки, строка используется для показа в UI. Тег json определяет имя поля в JSON, а не в Go.
	Error *rpcError `json:"error,omitempty"`
}

// rpcError — ошибка, которую Codex вернул вместо результата RPC.
type rpcError struct {
	// Числовой код ошибки JSON-RPC. Тег json определяет имя поля в JSON, а не в Go.
	Code int `json:"code"`
	// Человекочитаемый текст ошибки. Тег json определяет имя поля в JSON, а не в Go.
	Message string `json:"message"`
}

// client — дочерний процесс Codex и транспорт JSONL. pending связывает ответы с ожидающими вызовами call.
type client struct {
	// Описание запущенного процесса и доступ к его жизненному циклу.
	cmd *exec.Cmd
	// Пишущий конец stdin дочернего процесса с возможностью закрытия.
	input io.WriteCloser
	// Mutex только для записи JSONL: два запроса не должны перемешать байты.
	writeMu sync.Mutex
	// Mutex для совместного состояния, которое используют HTTP goroutine и reader Codex.
	mu sync.Mutex
	// Последовательный счётчик идентификаторов RPC.
	next int
	// Таблица id → канал, на котором соответствующий вызов ждёт ответ.
	pending map[string]chan packet
	// Канал сигнала завершения процесса; передавать данные в него не нужно, достаточно close.
	done chan struct{}
}

// startClient — Запускает app-server и goroutine чтения его stdout.
func startClient(binary, workspace string, event func(packet), exited func(error), homes ...string) (*client, error) {
	home := ""
	if len(homes) > 0 {
		home = homes[0]
	}
	// Описывает запуск Codex с аргументом app-server. Shell не используется, текст пользователя не превращается в командную строку.
	cmd := exec.Command(binary, "app-server")
	// Изолируем авторизацию от расширения и от других пользователей.
	if home != "" {
		cmd.Args = append(cmd.Args, "-c", `cli_auth_credentials_store="file"`)
		// Одно новое read-only подключение; архивные MCP-профили не включаем.
		cmd.Args = append(cmd.Args, "-c", `mcp_servers={figma_preview={url="https://mcp.figma.com/mcp",enabled=true,required=false,enabled_tools=["whoami","get_metadata","get_design_context","get_screenshot","get_variable_defs"]}}`, "-c", `mcp_oauth_credentials_store="file"`)
		legacy, err := disabledLegacyFigma(home)
		if err != nil {
			return nil, err
		}
		cmd.Args = append(cmd.Args, legacy...)
		for _, item := range os.Environ() {
			name, _, _ := strings.Cut(item, "=")
			// Не подмешиваем общую авторизацию из окружения Go.
			if name != "CODEX_HOME" && name != "OPENAI_API_KEY" && name != "CODEX_API_KEY" && name != "CODEX_ACCESS_TOKEN" {
				cmd.Env = append(cmd.Env, item)
			}
		}
		cmd.Env = append(cmd.Env, "CODEX_HOME="+home)
	}
	// Задаёт рабочую директорию дочернего процесса. Само по себе cwd не является sandbox.
	cmd.Dir = workspace
	// Направляет диагностические сообщения Codex в терминал сервиса, отдельно от stdout с JSONL.
	cmd.Stderr = os.Stderr
	// Создаёт канал ввода процесса. Через input Go будет писать JSON-запросы Codex.
	input, err := cmd.StdinPipe()
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		return nil, err
	}
	// Создаёт канал чтения stdout Codex: ответы и уведомления поступят через output.
	output, err := cmd.StdoutPipe()
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		// Закрывает уже открытый pipe, если следующий шаг запуска не удался.
		input.Close()
		return nil, err
	}
	// Действительно запускает app-server; не ждёт его завершения.
	if err = cmd.Start(); err != nil {
		// Закрывает уже открытый pipe, если следующий шаг запуска не удался.
		input.Close()
		return nil, err
	}
	// Создаёт транспортный клиент: процесс, ввод, таблицу ожидаемых ответов и канал завершения.
	c := &client{cmd: cmd, input: input, pending: make(map[string]chan packet), done: make(chan struct{})}
	// Начинает отдельную goroutine: она будет работать параллельно с вызывающим кодом.
	go func() {
		// Создаёт построчное чтение stdout. Одна строка JSONL соответствует одному сообщению протокола.
		scanner := bufio.NewScanner(output)
		// Начальный буфер 64 KiB, максимальная строка 16 MiB: стандартного лимита Scanner может не хватить для событий с diff.
		scanner.Buffer(make([]byte, 64*1024), 16*1024*1024)
		// Читает следующие строки, пока stdout открыт и нет ошибки чтения.
		for scanner.Scan() {
			// Создаёт переменную для разобранного сообщения протокола.
			var p packet
			// Разбирает строку как packet; если строка не JSON, она будет пропущена.
			if err := json.Unmarshal(scanner.Bytes(), &p); err != nil {
				continue
			}
			// Сообщение с method — событие или запрос от Codex; ответ на наш RPC не содержит method.
			if p.Method != "" {
				// Передаёт событие/обратный запрос сервису верхнего уровня.
				event(p)
				continue
			}
			// Захватывает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
			c.mu.Lock()
			// Находит канал того вызова call, который ждёт ответ с данным id.
			reply := c.pending[string(p.ID)]
			// Освобождает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
			c.mu.Unlock()
			// Ответ передаётся только если вызов ещё ожидается; поздние ответы после таймаута игнорируются.
			if reply != nil {
				// Отправляет пакет в буферизированный канал соответствующего вызова call.
				reply <- p
			}
		}
		// После завершения чтения проверяет, был ли это EOF или ошибка Scanner.
		scanErr := scanner.Err()
		// При ошибке чтения не оставляет работающий процесс без потребителя stdout.
		if scanErr != nil {
			// Принудительно завершает дочерний процесс; ошибка kill игнорируется, например если процесс уже завершился.
			_ = cmd.Process.Kill()
		}
		// Дожидается завершения процесса и освобождает связанные ресурсы ОС.
		err := cmd.Wait()
		// При ошибке чтения не оставляет работающий процесс без потребителя stdout.
		if scanErr != nil {
			// Приоритет отдаётся причине поломки протокольного потока, а не вторичной ошибке завершения процесса.
			err = scanErr
		}
		// Закрывает канал завершения. Все ожидающие call могут немедленно выйти с ошибкой.
		close(c.done)
		// Уведомляет сервис об отключении Codex; сервис сбросит busy/connected и покажет причину в UI.
		exited(err)
	}()
	// Возвращает готовый транспортный клиент без ошибки.
	return c, nil
}

// send — Последовательно пишет одно JSONL-сообщение в stdin.
func (c *client) send(value any) error {
	// Захватывает блокировку записи JSONL. Остальные goroutine используют тот же mutex для согласованного доступа.
	c.writeMu.Lock()
	// Откладывает освобождение блокировку записи JSONL. Это выполнится при выходе из функции.
	defer c.writeMu.Unlock()
	// Кодирует значение в JSON, добавляет перевод строки и пишет в stdin Codex.
	return json.NewEncoder(c.input).Encode(value)
}

// call — Отправляет RPC с id и ожидает именно его ответ либо отмену.
func (c *client) call(ctx context.Context, method string, params any, result any) error {
	// Захватывает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	c.mu.Lock()
	// Выделяет следующий числовой id RPC; выполняется под mutex.
	c.next++
	// Преобразует счётчик в строковый ключ для map pending.
	id := fmt.Sprint(c.next)
	// Создаёт канал на один ответ. Буфер позволяет reader goroutine передать ответ до начала ожидания.
	ch := make(chan packet, 1)
	// Регистрирует ожидание до отправки запроса, чтобы не пропустить быстрый ответ.
	c.pending[id] = ch
	// Освобождает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	c.mu.Unlock()
	// При любом выходе из call удаляет запись ожидания под mutex — при успехе, ошибке и таймауте.
	defer func() { c.mu.Lock(); delete(c.pending, id); c.mu.Unlock() }()
	// Отправляет RPC. RawMessage оставляет id JSON-числом, а не превращает его в строку в кавычках.
	if err := c.send(map[string]any{"id": json.RawMessage(id), "method": method, "params": params}); err != nil {
		return err
	}
	// Ожидает первое из событий нескольких каналов: ответ, остановка процесса или отмена контекста.
	select {
	// Ветка получения ответа именно на этот RPC.
	case p := <-ch:
		// Проверяет протокольную ошибку Codex в ответе.
		if p.Error != nil {
			// Возвращает вызывающему коду имя метода и описание ошибки Codex.
			return fmt.Errorf("%s: %s", method, p.Error.Message)
		}
		// Разбирает result только если вызывающий код передал место для результата.
		if result != nil {
			// Заполняет структуру результата, которую вызывающий код передал указателем.
			return json.Unmarshal(p.Result, result)
		}
		return nil
	// Ветка для завершившегося дочернего процесса.
	case <-c.done:
		// Сообщает, что продолжать эту сессию невозможно; автоматическое переподключение пока не реализовано.
		return errors.New("Codex app-server stopped; restart the Go service to reconnect")
	// Ветка отмены/истечения времени ожидания RPC.
	case <-ctx.Done():
		// Возвращает context.Canceled или context.DeadlineExceeded.
		return ctx.Err()
	}
}

// close — Закрывает stdin, завершает процесс и ждёт сигнала reader goroutine. Это низкоуровневый shutdown, не отмена уже записанных файлов.
func (c *client) close() { _ = c.input.Close(); _ = c.cmd.Process.Kill(); <-c.done }
