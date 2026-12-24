package agent

// Начинает список импортов. Импорты дают доступ к пакетам, но не запускают Codex.
import (
	// Импорт: Контексты отмены и ограничения времени ожидания.
	"context"
	"fmt"
	// Импорт: Разбор и формирование JSON для HTTP и Codex.
	"encoding/json"
	// Импорт: Интерфейсы чтения/записи и pipe.
	"io"
	// Импорт: HTTP-сервер, обработчики, запросы и коды статуса.
	"net/http"
	// Импорт: HTTP-запросы и запись ответов в памяти без реального сервера.
	"net/http/httptest"
	// Импорт: Файлы, окружение, stdin/stdout, системные сигналы.
	"os"
	// Импорт: Запуск внешнего процесса Codex или Git.
	"os/exec"
	// Импорт: Построение и нормализация путей файловой системы.
	"path/filepath"
	// Импорт: Проверки и преобразования строк.
	"strings"
	// Импорт: Средства Go для запуска тестов, ошибок, временных папок и очистки.
	"testing"
	// Импорт: Длительности таймаутов.
	"time"
)

// TestEventsPreserveMessagesAndClearApprovals — Проверяет сборку потокового текста, фильтрацию другой беседы и очистку по завершении.
func TestEventsPreserveMessagesAndClearApprovals(t *testing.T) {
	// Создаёт изолированное состояние сервиса с временной рабочей папкой; сам процесс здесь не стартует.
	s := New(t.TempDir(), "codex")
	// Задаёт известный идентификатор беседы для тестирования фильтрации событий.
	s.state.ThreadID = "thread-1"
	// Создаёт тестовый helper, передающий событие прямо в обработчик без транспорта.
	event := func(method, data string) { s.event(packet{Method: method, Params: json.RawMessage(data)}) }
	// Имитирует уведомление Codex turn/started: его JSON проходит настоящий обработчик Service.event.
	event("turn/started", `{"threadId":"thread-1","turn":{"id":"turn-1"}}`)
	// Имитирует уведомление Codex item/agentMessage/delta: его JSON проходит настоящий обработчик Service.event.
	event("item/agentMessage/delta", `{"threadId":"thread-1","itemId":"msg-1","delta":"Hello"}`)
	// Имитирует уведомление Codex item/agentMessage/delta: его JSON проходит настоящий обработчик Service.event.
	event("item/agentMessage/delta", `{"threadId":"thread-1","itemId":"msg-1","delta":" world"}`)
	// Имитирует уведомление Codex item/agentMessage/delta: чужая беседа должна быть проигнорирована.
	event("item/agentMessage/delta", `{"threadId":"unrelated","itemId":"other","delta":"Ignore"}`)
	// Имитирует уведомление Codex item/completed: его JSON проходит настоящий обработчик Service.event.
	event("item/completed", `{"threadId":"thread-1","item":{"id":"msg-1","type":"agentMessage","text":"Hello world!"}}`)
	// Имитирует обратный запрос разрешения с id; после него в state должен появиться ожидающий approval.
	s.event(packet{ID: json.RawMessage(`"approval-1"`), Method: "item/fileChange/requestApproval", Params: json.RawMessage(`{"reason":"edit file"}`)})
	// Проверяет одновременно busy, число разрешений, отсутствие чужого сообщения и корректный финальный текст.
	if !s.state.Busy || len(s.state.Approvals) != 1 || len(s.state.Messages) != 1 || s.state.Messages[0].Text != "Hello world!" {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatalf("unexpected state: %+v", s.state)
	}
	// Имитирует уведомление Codex turn/completed: его JSON проходит настоящий обработчик Service.event.
	event("turn/completed", `{"turn":{"status":"interrupted"}}`)
	// Проверяет очистку busy, approvals и turnID после завершения.
	if s.state.Busy || len(s.state.Approvals) != 0 || s.turnID != "" {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal("turn not cleared")
	}
}

// TestHTTPRejectsParallelAndInvalidRequests — Проверяет HTTP-ошибки для параллельной задачи, пустого текста и неверного разрешения.
func TestHTTPRejectsParallelAndInvalidRequests(t *testing.T) {
	// Создаёт изолированное состояние сервиса с временной рабочей папкой; сам процесс здесь не стартует.
	s := New(t.TempDir(), "codex")
	// В connect означает успешное подключение; в тесте искусственно имитирует подключённый сервис.
	s.state.Connected = true
	// Помечает сервис занятым, запрещая второй параллельный запрос к тому же workspace.
	s.state.Busy = true
	// Создаёт HTTP-маршрутизатор: он выбирает обработчик по методу и пути запроса.
	mux := http.NewServeMux()
	// Подключает настоящие обработчики сервиса к тестовому HTTP-маршрутизатору.
	s.Register(mux)
	// Начинает табличный тест: описывает несколько входов и ожидаемые HTTP-коды.
	for _, tc := range []struct {
		// Поля тестового сценария: endpoint и строка JSON-запроса.
		path, body string
		// Поле с ожидаемым HTTP-кодом ответа.
		status int
	}{
		// Четыре сценария: занятый сервис →409; пустой текст →400; запрещённый тип approval →400; несуществующий id →404.
		{"message", `{"text":"change footer"}`, 409}, {"message", `{"text":" "}`, 400}, {"approval", `{"id":"1","decision":"acceptForSession"}`, 400}, {"approval", `{"id":"1","decision":"accept"}`, 404},
	} {
		// Формирует тестовый HTTP POST в памяти с указанным путём и телом; сеть и браузер не нужны.
		r := httptest.NewRequest("POST", "/api/agent/"+tc.path, strings.NewReader(tc.body))
		// Создаёт in-memory HTTP-ответ: можно проверить статус и тело без открытия порта.
		w := httptest.NewRecorder()
		// Передаёт тестовый запрос настоящему маршрутизатору.
		mux.ServeHTTP(w, r)
		// Сравнивает полученный HTTP-код с ожидаемым для данного сценария.
		if w.Code != tc.status {
			// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
			t.Fatalf("%s: %d %s", tc.path, w.Code, w.Body.String())
		}
	}
}

// TestFakeCodexProcess — Тестовый subprocess, имитирующий протокол Codex без модели и оплаты.
func TestFakeCodexProcess(t *testing.T) {
	// Fake-процесс включается только специальной переменной; обычный запуск тестов не должен читать stdin бесконечно.
	if os.Getenv("MITODERM_TEST_CODEX") != "1" {
		return
	}
	// Fake Codex читает запросы от родительского Go-теста через stdin.
	decoder := json.NewDecoder(os.Stdin)
	// Fake Codex отправляет JSON-ответы в stdout родителю.
	encoder := json.NewEncoder(os.Stdout)
	threadNumber := 0
	// Бесконечный цикл тестового протокольного сервера до EOF на stdin.
	for {
		// Создаёт переменную для разобранного сообщения протокола.
		var p packet
		// Проверяет завершение входного потока или ошибку JSON в fake-процессе.
		if decoder.Decode(&p) != nil {
			// Завершает fake-процесс успешно после закрытия ввода.
			os.Exit(0)
		}
		// По умолчанию fake-сервер отвечает пустым JSON-объектом.
		var result any = map[string]any{}
		// Выбирает обработку по имени события Codex.
		switch p.Method {
		// Initialized — уведомление без id: отвечать на него не нужно.
		case "initialized":
			continue
			// Имитирует создание беседы в fake-сервере.
		case "mcpServerStatus/list":
			auth := "notLoggedIn"
			if _, err := os.Stat(filepath.Join(os.Getenv("CODEX_HOME"), "test-figma-preview")); err == nil {
				auth = "oAuth"
			}
			result = map[string]any{"data": []any{map[string]any{"name": "figma_preview", "authStatus": auth}}, "nextCursor": nil}
		case "mcpServer/oauth/login":
			_ = os.WriteFile(filepath.Join(os.Getenv("CODEX_HOME"), "test-figma-preview"), []byte("authorized"), 0600)
			result = map[string]any{"authorizationUrl": "https://www.figma.com/oauth?state=test"}
		case "mcpServer/tool/call":
			var request struct {
				Tool      string `json:"tool"`
				Arguments struct {
					FileKey string `json:"fileKey"`
					NodeID  string `json:"nodeId"`
				} `json:"arguments"`
			}
			_ = json.Unmarshal(p.Params, &request)
			if request.Tool == "whoami" {
				result = map[string]any{"structuredContent": map[string]string{"email": "figma@example.com"}}
			} else if request.Arguments.FileKey == "denied" {
				result = map[string]any{"isError": true, "content": []any{map[string]string{"type": "text", "text": "Permission denied"}}}
			} else {
				result = map[string]any{"content": []any{map[string]string{"type": "text", "text": "<frame id=\"1:2\" />"}}}
			}
		case "account/read":
			data, _ := os.ReadFile(filepath.Join(os.Getenv("CODEX_HOME"), "test-account"))
			result = map[string]any{"account": nil}
			if len(data) > 0 {
				result = map[string]any{"account": map[string]string{"type": "chatgpt", "email": string(data)}}
			}
		case "account/login/start":
			home := os.Getenv("CODEX_HOME")
			// Подставной аккаунт проверяет, что процесс получил именно свою папку.
			email := filepath.Base(filepath.Dir(home))
			if email == "accounts" {
				email = filepath.Base(home) + "@openai.example"
			}
			_ = os.WriteFile(filepath.Join(home, "test-account"), []byte(email), 0600)
			result = map[string]string{"loginId": "login-test", "authUrl": "https://auth.openai.com/test"}
		case "account/login/cancel":
		case "account/logout":
			_ = os.Remove(filepath.Join(os.Getenv("CODEX_HOME"), "test-account"))
		case "thread/start":
			threadNumber++
			_ = os.WriteFile(filepath.Join(os.Getenv("CODEX_HOME"), "test-last-thread.json"), p.Params, 0600)
			// Задаёт ожидаемый тестом ответ с id фиктивной беседы.
			result = map[string]any{"thread": map[string]string{"id": "fake-thread"}}
			if threadNumber > 1 {
				result = map[string]any{"thread": map[string]string{"id": fmt.Sprintf("fake-thread-%d", threadNumber)}}
			}
		case "thread/resume":
			var req struct {
				ThreadID string `json:"threadId"`
			}
			_ = json.Unmarshal(p.Params, &req)
			_ = os.WriteFile(filepath.Join(os.Getenv("CODEX_HOME"), "test-last-resume.json"), p.Params, 0600)
			if req.ThreadID == "missing-rollout" {
				_ = encoder.Encode(map[string]any{"id": p.ID, "error": map[string]any{"code": -32602, "message": "no rollout found for thread id " + req.ThreadID}})
				continue
			}
			result = map[string]any{"thread": map[string]string{"id": req.ThreadID}}
		case "thread/delete":
			_ = os.WriteFile(filepath.Join(os.Getenv("CODEX_HOME"), "test-last-delete.json"), p.Params, 0600)
		case "thread/compact/start":
			var req struct {
				ThreadID string `json:"threadId"`
			}
			_ = json.Unmarshal(p.Params, &req)
			_ = os.WriteFile(filepath.Join(os.Getenv("CODEX_HOME"), "test-last-compact.json"), p.Params, 0600)
			_ = encoder.Encode(map[string]any{"method": "turn/started", "params": map[string]any{"threadId": req.ThreadID, "turn": map[string]string{"id": "compact-turn"}}})
			_ = encoder.Encode(map[string]any{"method": "turn/completed", "params": map[string]any{"threadId": req.ThreadID, "turn": map[string]string{"id": "compact-turn", "status": "completed"}}})
		// Имитирует старт задачи без обращения к модели.
		case "turn/start":
			_ = os.WriteFile(filepath.Join(os.Getenv("CODEX_HOME"), "test-last-turn.json"), p.Params, 0600)
			// Fake-сервер отправляет уведомление turn/started в stdout, чтобы проверить обновление состояния родителя.
			var req struct {
				ThreadID string `json:"threadId"`
			}
			_ = json.Unmarshal(p.Params, &req)
			_ = encoder.Encode(map[string]any{"method": "turn/started", "params": map[string]any{"threadId": req.ThreadID, "turn": map[string]string{"id": "fake-turn"}}})
			// Возвращает id фиктивной задачи.
			result = map[string]any{"turn": map[string]string{"id": "fake-turn"}}
		// Имитирует обработку запроса остановки в fake-сервере.
		case "turn/interrupt":
			// Fake-сервер отправляет уведомление turn/completed в stdout, чтобы проверить обновление состояния родителя.
			_ = encoder.Encode(map[string]any{"method": "turn/completed", "params": map[string]any{"turn": map[string]string{"status": "interrupted"}}})
		}
		// Пишет ответ с тем же id, чтобы родительский call правильно его сопоставил.
		_ = encoder.Encode(map[string]any{"id": p.ID, "result": result})
	}
}

// TestProcessLifecycle — Проверяет настоящий запуск fake-процесса, начало задачи и interrupt.
func TestProcessLifecycle(t *testing.T) {
	// Включает fake-режим у дочернего тестового процесса. Go восстановит окружение после теста.
	t.Setenv("MITODERM_TEST_CODEX", "1")
	// Получает путь к текущему скомпилированному тестовому бинарнику, который станет fake Codex.
	binary, err := os.Executable()
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal(err)
	}
	// Создаёт путь временного запускающего скрипта; пользовательские файлы не затрагиваются.
	script := filepath.Join(t.TempDir(), "fake-codex")
	// Записывает исполняемый временный shell-скрипт (0700). Он запускает только текущий тестовый бинарник с TestFakeCodexProcess; кавычки в пути экранируются.
	if err = os.WriteFile(script, []byte("#!/bin/sh\nexec '"+strings.ReplaceAll(binary, "'", "'\\''")+"' -test.run=^TestFakeCodexProcess$\n"), 0700); err != nil {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal(err)
	}
	// Настраивает сервис запускать fake-скрипт вместо настоящего Codex.
	s := New(t.TempDir(), script)
	s.home = t.TempDir()
	// Гарантирует остановку fake-процесса при выходе из теста.
	defer s.Close()
	// Ограничивает тестовое подключение пятью секундами, чтобы тест не завис навсегда.
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	// Планирует освобождение ресурсов контекста/таймера при выходе из функции; не отменяет его немедленно.
	defer cancel()
	// Выполняет настоящий код подключения сервиса, но к fake-процессу.
	if err = s.connect(ctx); err != nil {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal(err)
	}
	// Создаёт HTTP-маршрутизатор: он выбирает обработчик по методу и пути запроса.
	mux := http.NewServeMux()
	// Подключает настоящие обработчики сервиса к тестовому HTTP-маршрутизатору.
	s.Register(mux)
	// Объявляет helper вызова HTTP API в памяти, возвращающий записанный ответ.
	call := func(path, body string) *httptest.ResponseRecorder {
		// Создаёт in-memory HTTP-ответ: можно проверить статус и тело без открытия порта.
		w := httptest.NewRecorder()
		// Создаёт тестовый POST и сразу вызывает настоящий маршрутизатор, записывая ответ в recorder.
		mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/agent/"+path, strings.NewReader(body)))
		// Возвращает recorder, чтобы тест проверил код и тело ответа.
		return w
	}
	// Вызывает API через helper и проверяет статус: 200 — старт/остановка должны пройти.
	if w := call("message", `{"text":"Inspect the component"}`); w.Code != 200 {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal(w.Body.String())
	}
	// Verify the actual context sent to the coding agent, not just documentation on disk.
	threadData, err := os.ReadFile(filepath.Join(s.home, "test-last-thread.json"))
	if err != nil {
		t.Fatal(err)
	}
	var thread struct {
		DeveloperInstructions string `json:"developerInstructions"`
	}
	if err := json.Unmarshal(threadData, &thread); err != nil {
		t.Fatal(err)
	}
	for _, rule := range []string{"src/app/config/README.md", "local JSON", "without the Go service", "Do not fetch component or page configuration"} {
		if !strings.Contains(thread.DeveloperInstructions, rule) {
			t.Fatalf("agent context misses rule %q", rule)
		}
	}
	// Захватывает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Lock()
	// Снимает флаг занятости под mutex для проверки после запуска задачи.
	busy := s.state.Busy
	// Освобождает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Unlock()
	// Проверяет, что старт задачи действительно установил busy.
	if !busy {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal("expected active turn")
	}
	// Вызывает API через helper и проверяет статус: 409 — повторная параллельная задача должна быть отклонена.
	if w := call("message", `{"text":"duplicate"}`); w.Code != 409 {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal("parallel turn accepted")
	}
	// Вызывает API через helper и проверяет статус: 200 — старт/остановка должны пройти.
	if w := call("interrupt", `{}`); w.Code != 200 {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal(w.Body.String())
	}
	// Захватывает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Lock()
	// Повторно читает флаг занятости после остановки задачи.
	busy = s.state.Busy
	// Освобождает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Unlock()
	// Проверяет, что завершение после interrupt действительно сняло busy.
	if busy {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal("turn did not stop")
	}
}

// TestInstalledCodexHandshake — Необязательная проверка handshake с установленным CLI; модель не вызывается.
func TestInstalledCodexHandshake(t *testing.T) {
	// Защищает реальную проверку от случайного запуска: она требует явного opt-in.
	if os.Getenv("MITODERM_REAL_CODEX_TEST") != "1" {
		// Помечает реальный handshake как пропущенный в обычном наборе тестов.
		t.Skip("opt-in protocol handshake; no model call")
	}
	// Находит настоящий Codex CLI через PATH текущего терминала.
	path, err := exec.LookPath("codex")
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal(err)
	}
	// Запускает настоящий app-server во временной рабочей папке; callbacks для этого короткого теста пустые.
	c, err := startClient(path, t.TempDir(), func(packet) {}, func(error) {})
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal(err)
	}
	// Гарантирует остановку реального app-server после проверки.
	defer c.close()
	// Ограничивает ожидание handshake 15 секундами.
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	// Планирует освобождение ресурсов контекста/таймера при выходе из функции; не отменяет его немедленно.
	defer cancel()
	// Готовит контейнер для произвольного JSON-результата initialize.
	var result map[string]any
	// Настоящий handshake представляет тестовый клиент и получает ответ initialize; запросов thread/start/turn/start к модели в этом тесте нет.
	if err = c.call(ctx, "initialize", map[string]any{"clientInfo": map[string]string{"name": "mitoderm_test", "version": "0.1"}}, &result); err != nil {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal(err)
	}
	// Отправляет подтверждение готовности клиента без id, то есть без ожидания отдельного ответа.
	if err = c.send(map[string]any{"method": "initialized", "params": map[string]any{}}); err != nil {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal(err)
	}
	// Проверяет, что handshake вернул содержательный результат.
	if len(result) == 0 {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal("empty handshake")
	}
}

// TestApprovalIsSentOnlyOnce — Проверяет передачу решения и невозможность подтвердить один запрос повторно.
func TestApprovalIsSentOnlyOnce(t *testing.T) {
	// Создаёт синхронный pipe в памяти для перехвата ответа разрешения.
	reader, writer := io.Pipe()
	// Закрывает читающую сторону pipe после теста.
	defer reader.Close()
	// Закрывает пишущую сторону pipe после теста.
	defer writer.Close()
	// Создаёт сервис без исполняемого Codex: в этом тесте нужен только перехват записи.
	s := New(t.TempDir(), "")
	// Подставляет writer pipe вместо stdin Codex, чтобы проверить отправленный JSON.
	s.client = &client{input: writer}
	// Заранее помещает один запрос разрешения в состояние для теста approve; id содержит исходное JSON-представление.
	s.state.Approvals = []Approval{{ID: `"request-1"`, Method: "item/fileChange/requestApproval", Details: json.RawMessage(`{}`)}}
	// Создаёт буферизированный канал для одного перехваченного JSON-ответа.
	received := make(chan map[string]any, 1)
	// Читает pipe в отдельной goroutine, иначе синхронная запись ответа заблокировалась бы.
	go func() { var reply map[string]any; _ = json.NewDecoder(reader).Decode(&reply); received <- reply }()
	// Создаёт HTTP-маршрутизатор: он выбирает обработчик по методу и пути запроса.
	mux := http.NewServeMux()
	// Подключает настоящие обработчики сервиса к тестовому HTTP-маршрутизатору.
	s.Register(mux)
	// Посылает одно решение дважды: первый ответ должен быть 200, повторный — 404.
	for _, want := range []int{200, 404} {
		// Создаёт in-memory HTTP-ответ: можно проверить статус и тело без открытия порта.
		w := httptest.NewRecorder()
		// Создаёт тестовый POST и сразу вызывает настоящий маршрутизатор, записывая ответ в recorder.
		mux.ServeHTTP(w, httptest.NewRequest("POST", "/api/agent/approval", strings.NewReader(`{"id":"\"request-1\"","decision":"decline"}`)))
		// Проверяет, что повторное подтверждение получило именно ожидаемый статус.
		if w.Code != want {
			// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
			t.Fatalf("got %d", w.Code)
		}
	}
	// Дожидается перехваченного ответа разрешения.
	reply := <-received
	// Проверяет, что исходный строковый id сохранился, а не превратился в двойную JSON-строку.
	if reply["id"] != "request-1" {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal(reply)
	}
	// Проверяет структуру result и точную передачу решения decline.
	if reply["result"].(map[string]any)["decision"] != "decline" {
		// Немедленно завершает этот тест с ошибкой и выводит диагностические значения. defer теста при этом выполняются.
		t.Fatal(reply)
	}
}
