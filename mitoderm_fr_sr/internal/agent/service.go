package agent

// Начинает список импортов. Импорты дают доступ к пакетам, но не запускают Codex.
import (
	"mitoderm.local/service/internal/componentbuilder"
	"mitoderm.local/service/internal/projectconfig"
	"mitoderm.local/service/internal/promptcontext"
	// Импорт: Контексты отмены и ограничения времени ожидания.
	"context"
	"mitoderm.local/service/internal/figma"
	"mitoderm.local/service/internal/images"
	// Импорт: Разбор и формирование JSON для HTTP и Codex.
	"encoding/json"
	// Импорт: Создание ошибок и проверка цепочки ошибок.
	"errors"
	// Импорт: Форматирование строк и сообщений об ошибках.
	"fmt"
	// Импорт: HTTP-сервер, обработчики, запросы и коды статуса.
	"net/http"
	// Импорт: Проверки и преобразования строк.
	"strings"
	// Импорт: Mutex для защиты совместно используемого состояния.
	"sync"
	// Импорт: Длительности таймаутов.
	"time"
)

// Message — сообщение пользователя или агента, возвращаемое интерфейсу через GET state.
type Message struct {
	// Идентификатор сообщения/запроса; используется для сопоставления, а не как текст пользователя. Тег json определяет имя поля в JSON, а не в Go.
	ID string `json:"id"`
	// Автор сообщения: user или assistant. Тег json определяет имя поля в JSON, а не в Go.
	Role string `json:"role"`
	// Текст сообщения/пользовательского запроса. Тег json определяет имя поля в JSON, а не в Go.
	Text string `json:"text"`
}

// Approval — запрос разрешения от Codex, ожидающий решения пользователя в UI.
type Approval struct {
	// Идентификатор сообщения/запроса; используется для сопоставления, а не как текст пользователя. Тег json определяет имя поля в JSON, а не в Go.
	ID string `json:"id"`
	// Имя метода JSON-RPC или события Codex. Тег json определяет имя поля в JSON, а не в Go.
	Method string `json:"method"`
	// Исходные параметры разрешения, показываемые в UI до решения пользователя. Тег json определяет имя поля в JSON, а не в Go.
	Details json.RawMessage `json:"details"`
}

// State — снимок беседы для интерфейса. Поля читаются и изменяются под Service.mu.
type State struct {
	Chats            []chatView           `json:"chats"`
	Usage            *tokenUsage          `json:"usage,omitempty"`
	UsageHistory     []usageStep          `json:"usageHistory"`
	TraceActions     []traceAction        `json:"traceActions"`
	Context          json.RawMessage      `json:"context,omitempty"`
	PreparedVersion  *versionPublication  `json:"preparedVersion,omitempty"`
	PublishedVersion *versionPublication  `json:"publishedVersion,omitempty"`
	Accounts         []accountProfileView `json:"accounts"`
	ActiveAccountID  string               `json:"activeAccountId"`
	AddingAccount    bool                 `json:"addingAccount"`
	PendingLogin     *Login               `json:"pendingLogin,omitempty"`
	// Авторизация относится к папке пользователя, не к JWT редактора.
	Account *Account `json:"account,omitempty"`
	Login   *Login   `json:"login,omitempty"`
	// Идентификатор беседы Codex. Одна беседа включает несколько turn. Тег json определяет имя поля в JSON, а не в Go.
	ThreadID string `json:"threadId"`
	// Есть ли активная задача; служит для блокировки параллельного запуска. Тег json определяет имя поля в JSON, а не в Go.
	Busy bool `json:"busy"`
	// Успешно ли создана сессия app-server. Сам флаг не доказывает доступность модели. Тег json определяет имя поля в JSON, а не в Go.
	Connected bool `json:"connected"`
	// История сообщений для интерфейса; периодически сохраняется в каталоге чатов.
	Messages []Message `json:"messages"`
	// Последние события команд и изменений файлов. Тег json определяет имя поля в JSON, а не в Go.
	Activities []string `json:"activities"`
	// Ожидающие решения пользователя запросы разрешений. Тег json определяет имя поля в JSON, а не в Go.
	Approvals []Approval `json:"approvals"`
	// Ошибка: указатель допускает отсутствие ошибки, строка используется для показа в UI. Тег json определяет имя поля в JSON, а не в Go.
	Error string `json:"error,omitempty"`
}

// Service — каталог бесед Codex и не более одной активной задачи в выбранной беседе.
type Service struct {
	chats          map[string]*localChat
	chatsLoaded    bool
	deletedChats   map[string]bool
	pendingVersion *versionPublication
	draftVersion   *versionPublication
	publishVersion func(string, string) error
	publishPage    func(string, string, string) error
	sources        *figma.Sources
	images         *images.Store
	outputSizes    map[string]int64
	preparing      bool
	// Mutex для совместного состояния, которое используют HTTP goroutine и reader Codex.
	mu sync.Mutex
	// Отдельный mutex: не допускает два одновременных connect или гонку connect с Close.
	connectMu sync.Mutex
	// Указатель на транспортный клиент app-server.
	client *client
	// Два строковых поля: рабочая папка frontend и путь/имя исполняемого Codex.
	workspace, binary string
	// Папка авторизации конкретного пользователя; устанавливается при создании.
	home string
	// Последнее завершение входа может прийти раньше ответа login/start.
	loginCompletedID string
	// Снимок данных, который сериализуется в HTTP state.
	state State
	// Идентификатор текущей задачи для адресной остановки.
	turnID string
	// Счётчик id сообщений пользователя.
	sequence int
}

// New — Конструктор состояния сервиса; не делает запрос к модели.
func New(workspace, binary string) *Service {
	// Создаёт сервис и пустые массивы, чтобы JSON возвращал [], а не null. Процесс Codex пока не запущен.
	return &Service{
		publishVersion: func(id, version string) error { return componentbuilder.RegisterVersion(workspace, id, version) },
		publishPage: func(id, source, version string) error {
			return componentbuilder.RegisterPageVersion(workspace, id, source, version)
		},
		workspace:   workspace,
		binary:      binary,
		outputSizes: map[string]int64{},
		state: State{
			Messages:     []Message{},
			Activities:   []string{},
			Approvals:    []Approval{},
			UsageHistory: []usageStep{},
			TraceActions: []traceAction{},
		},
	}

}

// Close — Завершает сервисный процесс при остановке программы.
func (s *Service) Close() {
	// Захватывает блокировку жизненного цикла подключения. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.connectMu.Lock()
	// Откладывает освобождение блокировку жизненного цикла подключения. Это выполнится при выходе из функции.
	defer s.connectMu.Unlock()
	// Проверяет, создан ли транспортный клиент прежде чем обращаться к нему.
	if s.client != nil {
		// Останавливает принадлежащий сервису дочерний процесс.
		s.client.close()
	}
}

// activity — Добавляет событие в ограниченный журнал. Вызывающий код должен уже удерживать s.mu.
func (s *Service) activity(text string) {
	// Добавляет событие команд/файлов в журнал для UI.
	s.state.Activities = append(s.state.Activities, text)
	// Ограничивает журнал 80 последними событиями.
	if len(s.state.Activities) > 80 {
		// Оставляет последние 80 записей. Это не ограничение размера истории сообщений.
		s.state.Activities = s.state.Activities[len(s.state.Activities)-80:]
	}
}

// event — Преобразует события Codex в состояние чата и запросы разрешений.
func (s *Service) event(p packet) {
	// Захватывает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Lock()
	// Откладывает освобождение блокировку общего состояния. Это выполнится при выходе из функции.
	defer s.mu.Unlock()
	var envelope struct {
		ThreadID string `json:"threadId"`
	}
	_ = json.Unmarshal(p.Params, &envelope)
	if envelope.ThreadID != "" && s.state.ThreadID != "" && envelope.ThreadID != s.state.ThreadID {
		return
	}
	defer func() {
		if p.Method == "turn/completed" || p.Method == "thread/tokenUsage/updated" || p.Method == "rawResponse/completed" || p.Method == "item/completed" {
			s.checkpointChatLocked()
		}
	}()
	if p.Method == "thread/tokenUsage/updated" {
		var update struct {
			ThreadID   string     `json:"threadId"`
			TokenUsage tokenUsage `json:"tokenUsage"`
		}
		if json.Unmarshal(p.Params, &update) == nil && update.ThreadID == s.state.ThreadID {
			s.state.Usage = &update.TokenUsage
		}
		return
	}
	if p.Method == "rawResponse/completed" {
		s.recordRawResponse(p)
		return
	}

	if p.Method == "account/login/completed" {
		s.loginEvent(p)
		return
	}
	// В event наличие id означает обратный запрос Codex, на который он ожидает ответ, а не просто уведомление.
	if len(p.ID) > 0 {
		// Распознаёт два поддержанных запроса разрешений: запуск команды и изменение файлов.
		if p.Method == "item/commandExecution/requestApproval" || p.Method == "item/fileChange/requestApproval" {
			// Добавляет запрос в состояние UI. Raw JSON id сохранён в строке, чтобы впоследствии вернуть его с исходным типом.
			s.state.Approvals = append(s.state.Approvals, Approval{string(p.ID), p.Method, p.Params})
		} else {
			// Показывает в журнале, что UI не умеет обрабатывать такой обратный запрос.
			s.activity("Unsupported Codex request: " + p.Method)
			// Проверяет, создан ли транспортный клиент прежде чем обращаться к нему.
			if s.client != nil {
				// Отвечает protocol error вместо бесконечного ожидания. Предлагает агенту задать вопрос обычным сообщением.
				_ = s.client.send(map[string]any{"id": p.ID, "error": map[string]any{"code": -32601, "message": "UI does not support this request. Ask the user in your next message instead."}})
			}
		}
		return
	}
	// Объявляет локальную структуру только с теми полями событий, которые нужны этому UI.
	var v struct {
		// Идентификатор беседы Codex. Одна беседа включает несколько turn. Тег json определяет имя поля в JSON, а не в Go.
		ThreadID string `json:"threadId"`
		TurnID   string `json:"turnId"`
		// Идентификатор элемента работы, например потокового сообщения. Тег json определяет имя поля в JSON, а не в Go.
		ItemID string `json:"itemId"`
		// Очередной фрагмент текста ответа. Тег json определяет имя поля в JSON, а не в Go.
		Delta string `json:"delta"`
		// Исходный id закрываемого запроса разрешения. Тег json определяет имя поля в JSON, а не в Go.
		RequestID json.RawMessage `json:"requestId"`
		// Описывает вложенные данные задачи: id, статус и возможную ошибку.
		Turn struct {
			// Идентификатор сообщения/запроса; используется для сопоставления, а не как текст пользователя. Тег json определяет имя поля в JSON, а не в Go.
			ID string `json:"id"`
			// Статус выполнения элемента или всей задачи. Тег json определяет имя поля в JSON, а не в Go.
			Status string `json:"status"`
			// Ошибка: указатель допускает отсутствие ошибки, строка используется для показа в UI.
			Error *struct {
				// Человекочитаемый текст ошибки. Тег json определяет имя поля в JSON, а не в Go.
				Message string `json:"message"`
			} `json:"error"`
		} `json:"turn"`
		// Описывает элемент работы агента: сообщение, команду или изменение файлов.
		Item eventItem `json:"item"`
		// Ошибка: указатель допускает отсутствие ошибки, строка используется для показа в UI.
		Error struct {
			// Человекочитаемый текст ошибки. Тег json определяет имя поля в JSON, а не в Go.
			Message string `json:"message"`
		} `json:"error"`
	}
	// Разбирает параметры уведомления. Ошибка здесь игнорируется; неизвестные поля JSON не мешают разбору.
	_ = json.Unmarshal(p.Params, &v)
	// Игнорирует события, явно относящиеся к другой беседе.
	if v.ThreadID != "" && s.state.ThreadID != "" && v.ThreadID != s.state.ThreadID {
		return
	}
	// Выбирает обработку по имени события Codex.
	switch p.Method {
	// Начало обработки одного пользовательского запроса.
	case "turn/started":
		// Запоминает id задачи; он потребуется для turn/interrupt.
		s.turnID = v.Turn.ID
		// Помечает сервис занятым, запрещая второй параллельный запрос к тому же workspace.
		s.state.Busy = true
	// Завершение задачи, включая завершение после interrupt.
	case "turn/completed":
		// Позднее уведомление другой задачи не должно завершать текущую.
		if s.turnID != "" && v.Turn.ID != "" && s.turnID != v.Turn.ID {
			return
		}
		s.completeVersion(v.Turn.Status, v.Turn.Error != nil)
		// Очищает id текущей задачи.
		s.turnID = ""
		// Разрешает отправку следующего сообщения.
		s.state.Busy = false
		// Убирает запросы разрешений, которые больше не относятся к активной задаче.
		s.state.Approvals = []Approval{}
		// Добавляет итоговый статус задачи в журнал.
		s.activity("Turn: " + v.Turn.Status)
		// Проверяет, приложена ли ошибка к итоговому результату turn.
		if v.Turn.Error != nil {
			// Сохраняет причину ошибки завершившейся задачи для показа пользователю.
			s.state.Error = v.Turn.Error.Message
		}
	// Получен очередной фрагмент текста ответа агента.
	case "item/agentMessage/delta":
		// Дописывает фрагмент к сообщению с этим itemId; false означает не заменять весь текст.
		s.message(v.ItemID, v.Delta, false)
	case "item/commandExecution/outputDelta", "item/fileChange/outputDelta":
		if s.outputSizes == nil {
			s.outputSizes = map[string]int64{}
		}
		s.outputSizes[v.ItemID] += int64(len(v.Delta))
	// Получено начало или завершение отдельного элемента работы агента.
	case "item/completed", "item/started":
		if p.Method == "item/completed" {
			turnID := v.TurnID
			if turnID == "" {
				turnID = s.turnID
			}
			s.recordTraceAction(turnID, v.Item)
		}
		// Для завершённого сообщения использует полный итоговый текст.
		if v.Item.Type == "agentMessage" && p.Method == "item/completed" {
			// Заменяет накопленные delta окончательным текстом, исключая дублирование ответа.
			s.message(v.Item.ID, v.Item.Text, true)
		}
		// Обрабатывает сведения о выполнении shell-команды.
		if v.Item.Type == "commandExecution" {
			// Показывает статус и команду; для трассировки сохраняется размер вывода без содержимого.
			s.activity(v.Item.Status + ": " + v.Item.Command)
		}
		// Обрабатывает сведения об изменённых файлах.
		if v.Item.Type == "fileChange" {
			// Проходит по файлам, перечисленным в событии; индекс не нужен.
			for _, f := range v.Item.Changes {
				// Добавляет статус и путь файла в журнал. Это не отображение полного diff.
				s.activity(v.Item.Status + ": " + f.Path)
			}
		}
	// Обработка отдельного уведомления об ошибке.
	case "error":
		// Запоминает текст ошибки Codex для UI.
		s.state.Error = v.Error.Message
	// Codex сообщает, что обратный запрос разрешён/закрыт.
	case "serverRequest/resolved":
		// Перебирает ожидающие разрешения, получая индекс и запись.
		for i, a := range s.state.Approvals {
			// Находит запрос по тому же непрозрачному id, который ранее пришёл от Codex.
			if a.ID == string(v.RequestID) {
				// Удаляет один элемент из slice, склеивая части до и после него.
				s.state.Approvals = append(s.state.Approvals[:i], s.state.Approvals[i+1:]...)
				break
			}
		}
	}
}

// message — Объединяет delta и полный текст по id сообщения. Вызывается под s.mu.
func (s *Service) message(id, text string, replace bool) {
	// Ищет уже существующее сообщение по его индексу в истории.
	for i := range s.state.Messages {
		// Проверяет принадлежность текста нужному сообщению.
		if s.state.Messages[i].ID == id {
			// Выбирает между полной заменой сообщения и добавлением delta.
			if replace {
				// Записывает полный финальный текст сообщения.
				s.state.Messages[i].Text = text
			} else {
				// Добавляет новый фрагмент к накопленному тексту.
				s.state.Messages[i].Text += text
			}
			return
		}
	}
	// Если id ещё не встречался, создаёт новое сообщение агента.
	s.state.Messages = append(s.state.Messages, Message{id, "assistant", text})
}

// connect — Создаёт процесс, выполняет handshake и открывает беседу.
func (s *Service) connect(ctx context.Context) error {
	// Захватывает блокировку жизненного цикла подключения. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.connectMu.Lock()
	// Откладывает освобождение блокировку жизненного цикла подключения. Это выполнится при выходе из функции.
	defer s.connectMu.Unlock()
	// Захватывает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Lock()
	if err := s.loadChatsLocked(); err != nil {
		s.mu.Unlock()
		return err
	}
	// Делает локальную копию флага подключения, пока mutex удерживается.
	connected := s.state.Connected
	// Делает локальную копию указателя клиента под mutex.
	c := s.client
	// Освобождает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Unlock()
	// Повторное connect к работающей сессии не создаёт ещё один процесс.
	if connected {
		return nil
	}
	c, err := s.ensureClient(ctx, c)
	if err != nil {
		return err
	}
	// Создаёт структуру для полей результата RPC, которые понадобятся дальше.
	var result struct {
		// Описывает беседу из ответа thread/start. Здесь используется только её id.
		Thread struct {
			// Идентификатор сообщения/запроса; используется для сопоставления, а не как текст пользователя. Тег json определяет имя поля в JSON, а не в Go.
			ID string `json:"id"`
		} `json:"thread"`
	}
	// Запрашивает новую беседу, передавая рабочую папку и настройки прав. Пользовательский turn ещё не запущен.
	method := "thread/start"
	s.mu.Lock()
	threadID := s.state.ThreadID
	s.mu.Unlock()
	if threadID != "" {
		method = "thread/resume"
	}
	params := map[string]any{
		// Разрешает запись в workspace в рамках sandbox и запрос разрешений по инициативе Codex; ограничения ОС и конфигурации также действуют.
		"cwd": s.workspace, "sandbox": "workspace-write", "approvalPolicy": "on-request",
		// Задаёт постоянные инструкции агенту: читать правила проекта, сохранять чужие изменения, проверять код, отвечать на языке пользователя, не делать commit/push/deploy без запроса. Это инструкция модели, не системный запрет ОС.
		"developerInstructions": "You work on the Mitoderm frontend. Read AGENTS.md, src/app/components/AI_WORKFLOW.md and the relevant component GUIDELINE.md before changes. For new sections or ComponentBuilder requests, first read src/app/versioning/ComponentBuilder/README.md and all guides it links; validate the insertion anchors against the current source before editing. Read src/app/config/README.md before configuration changes. Component and page configuration is local JSON and can be inspected without the Go service. Do not fetch component or page configuration through HTTP APIs. Preserve unrelated user changes. Test relevant changes. Reply in the user's language. Ask clarification in ordinary assistant messages; this client supports command/file approvals, not interactive question tools. Do not commit, push or deploy unless explicitly asked.",
		// Передаёт указатель на result для заполнения из JSON-ответа thread/start.
	}
	if threadID != "" {
		params["threadId"] = threadID
		params["excludeTurns"] = true
	}
	err = c.call(ctx, method, params, &result)
	recoveryWarning := ""
	if err != nil && method == "thread/resume" && isMissingRollout(err) {
		s.mu.Lock()
		if chat := s.chats[threadID]; chat != nil {
			chat.RemoteMissing = true
		}
		s.restoreChatLocked(&localChat{})
		recoveryWarning = "История Codex предыдущего чата недоступна. Локальная копия сохранена; открыт новый чат с пустым контекстом модели."
		if saveErr := s.saveChatsLocked(); saveErr != nil {
			recoveryWarning += " Не удалось сохранить каталог: " + saveErr.Error()
		}
		s.mu.Unlock()
		method = "thread/start"
		delete(params, "threadId")
		delete(params, "excludeTurns")
		result.Thread.ID = ""
		err = c.call(ctx, method, params, &result)
	}
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		return err
	}
	if result.Thread.ID == "" {
		return errors.New("Codex did not return a thread ID")
	}
	// Захватывает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Lock()
	// Сохраняет идентификатор беседы для всех следующих turn/start.
	s.state.ThreadID = result.Thread.ID
	// Handshake и thread/start завершены: интерфейс может отправлять сообщения.
	s.state.Connected = true
	// Очищает предыдущую отображаемую ошибку, сохраняя предупреждение о восстановлении.
	s.state.Error = recoveryWarning
	s.checkpointChatLocked()
	// Освобождает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Unlock()
	return nil
}

func isMissingRollout(err error) bool {
	return err != nil && strings.Contains(strings.ToLower(err.Error()), "no rollout found")
}

// routes — Регистрирует HTTP API сервиса агента.
func (s *Service) routes(mux *http.ServeMux) {
	s.chatRoutes(mux)
	provider := &figmaMCP{service: s}
	figma.New(provider).Register(mux)
	if s.home != "" {
		s.sources = figma.NewSources(s.home, provider, figmaServer)
		s.sources.Register(mux)
		s.images = images.New(s.home, nil)
		s.images.Register(mux)
	}
	// Регистрирует чтение состояния под mutex. Браузер вызывает этот endpoint раз в 700 мс при открытом чате.
	mux.HandleFunc("GET /api/agent/state", func(w http.ResponseWriter, r *http.Request) { s.mu.Lock(); defer s.mu.Unlock(); respond(w, s.state) })
	// Регистрирует запрос кнопки «Подключить Codex».
	mux.HandleFunc("POST /api/agent/connect", func(w http.ResponseWriter, r *http.Request) {
		// Ограничивает подключение 45 секундами и связывает его отмену с HTTP-запросом.
		ctx, cancel := context.WithTimeout(r.Context(), 45*time.Second)
		// Планирует освобождение ресурсов контекста/таймера при выходе из функции; не отменяет его немедленно.
		defer cancel()
		// Выполняет запуск/handshake/создание thread; при ошибке возвращает HTTP 502.
		if err := s.connect(ctx); err != nil {
			// Отправляет клиенту ошибку:  err.Error(), http.StatusBadGateway. Последующий return прекращает обработку.
			http.Error(w, err.Error(), http.StatusBadGateway)
			return
		}
		// Возвращает {"ok":true}; подробное состояние UI получает отдельным GET state.
		respond(w, map[string]bool{"ok": true})
	})
	// Связывает отправку сообщения с запуском очередного turn.
	mux.HandleFunc("POST /api/agent/message", s.startTurn)
	// Регистрирует HTTP-команду остановки текущей задачи.
	mux.HandleFunc("POST /api/agent/interrupt", func(w http.ResponseWriter, r *http.Request) {
		// Захватывает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
		s.mu.Lock()
		// Читает согласованный снимок клиента, задачи и беседы под mutex.
		c, id, thread := s.client, s.turnID, s.state.ThreadID
		// Освобождает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
		s.mu.Unlock()
		// Отклоняет остановку, если процесса нет или turn ещё не получил id.
		if c == nil || id == "" {
			// Отправляет клиенту ошибку:  "No running turn yet", http.StatusConflict. Последующий return прекращает обработку.
			http.Error(w, "No running turn yet", http.StatusConflict)
			return
		}
		// Отводит до 10 секунд на подтверждение команды остановки.
		ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
		// Планирует освобождение ресурсов контекста/таймера при выходе из функции; не отменяет его немедленно.
		defer cancel()
		// Передаёт Codex адресную отмену текущего turn. Это не rollback файлов.
		if err := c.call(ctx, "turn/interrupt", map[string]string{"threadId": thread, "turnId": id}, nil); err != nil {
			// Отправляет клиенту ошибку:  err.Error(), 502. Последующий return прекращает обработку.
			http.Error(w, err.Error(), 502)
			return
		}
		// Возвращает {"ok":true}; подробное состояние UI получает отдельным GET state.
		respond(w, map[string]bool{"ok": true})
	})
	// Связывает решение пользователя о разрешении с обработчиком approve.
	mux.HandleFunc("POST /api/agent/approval", s.approve)
}

// startTurn — Проверяет запрос, резервирует busy и передаёт сообщение модели.
func (s *Service) startTurn(w http.ResponseWriter, r *http.Request) {
	// Создаёт локальную структуру допустимых полей HTTP-запроса; лишние настройки CLI из браузера не используются.
	var req struct {
		ThreadID string `json:"threadId,omitempty"`
		// Текст сообщения/пользовательского запроса. Тег json определяет имя поля в JSON, а не в Go.
		Text          string          `json:"text"`
		Context       json.RawMessage `json:"context,omitempty"`
		VersionAction *versionAction  `json:"versionAction,omitempty"`
	}
	// Требует корректный JSON и непустой текст после удаления пробелов.
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 128*1024)).Decode(&req); err != nil || strings.TrimSpace(req.Text) == "" {
		// Отправляет клиенту ошибку:  "A non-empty text is required", 400. Последующий return прекращает обработку.
		http.Error(w, "A non-empty text is required", 400)
		return
	}
	input, err := formatAgentInput(req.Text, req.Context)
	if err != nil {
		http.Error(w, "Invalid agent context", 400)
		return
	}
	s.mu.Lock()
	if req.ThreadID != "" && req.ThreadID != s.state.ThreadID {
		s.mu.Unlock()
		http.Error(w, "Выбранный чат изменился. Повторите запрос.", 409)
		return
	}
	if !s.state.Connected || s.state.Busy || s.preparing {
		s.mu.Unlock()
		http.Error(w, "Connect first and wait for the current turn", 409)
		return
	}
	var resume *versionPublication
	// Общий чат может отправить сообщение без JSON-контекста после Stop или
	// повторного открытия. Продолжаем активный черновик, не теряя публикацию.
	if req.VersionAction == nil && s.draftVersion != nil && (len(req.Context) == 0 || strings.TrimSpace(string(req.Context)) == "null") {
		req.Context = append(json.RawMessage(nil), s.draftVersion.Context...)
	}
	if req.VersionAction == nil && matchesDraft(req.Context, s.draftVersion) {
		copy := *s.draftVersion
		resume = &copy
	}
	if req.VersionAction == nil && resume == nil {
		var target draftContext
		if json.Unmarshal(req.Context, &target) == nil && target.PreparedVersion != nil {
			s.mu.Unlock()
			http.Error(w, "Черновик не найден в этой сессии. Повторно откройте нужную задачу.", 409)
			return
		}
	}
	s.preparing = true
	s.mu.Unlock()
	defer func() { s.mu.Lock(); s.preparing = false; s.mu.Unlock() }()
	preparationCtx, stopPreparation := context.WithTimeout(r.Context(), 90*time.Second)
	// Производные пути страницы берём из карты сервера, а не из JSON браузера.
	if req.VersionAction != nil {
		config, err := projectconfig.Load(s.workspace)
		if err != nil {
			stopPreparation()
			http.Error(w, err.Error(), 400)
			return
		}
		kind, id := projectconfig.ComponentKind, req.VersionAction.ComponentID
		if req.VersionAction.Kind == "page" {
			kind, id = projectconfig.PageKind, req.VersionAction.EntityID
		}
		loc, err := config.LocateVersion(kind, id, req.VersionAction.SourceVersion)
		if err != nil {
			stopPreparation()
			http.Error(w, err.Error(), 400)
			return
		}
		var fields map[string]json.RawMessage
		if json.Unmarshal(req.Context, &fields) != nil || fields == nil {
			stopPreparation()
			http.Error(w, "Page context required", 400)
			return
		}
		req.VersionAction.root, _ = config.EntityRoot(kind)
		fields["guidelinePath"], _ = json.Marshal(loc.GuidelinePath)
		req.Context, _ = json.Marshal(fields)
	}
	var prepared promptcontext.Prepared
	var updatedContext json.RawMessage
	var prepareErr error
	if resume != nil {
		prepared, updatedContext, prepareErr = prepareDraftContinuation(preparationCtx, req.Text, req.Context, resume, s.prepareFigma)
	} else {
		prepared, updatedContext, prepareErr = prepareWithVersionAction(preparationCtx, req.Text, req.Context, req.VersionAction, func(id, source, operation string) (string, error) {
			if req.VersionAction != nil && req.VersionAction.Kind == "page" {
				return componentbuilder.PrepareEntityVersion(s.workspace, projectconfig.PageKind, id, source, operation)
			}
			version, err := componentbuilder.PrepareVersionOnce(s.workspace, id, source, operation)
			if err != nil {
				return "", err
			}
			return version, nil
		}, s.prepareFigma)

	}
	stopPreparation()
	if prepareErr != nil {
		http.Error(w, "Не удалось подготовить контекст: "+prepareErr.Error(), 502)
		return
	}
	input, err = formatAgentInput(prepared.Prompt, updatedContext)
	if err != nil {
		http.Error(w, "Invalid agent context", 400)
		return
	}
	s.mu.Lock()
	// Не позволяет запустить задачу до подключения или поверх ещё выполняющейся задачи.
	if !s.state.Connected || s.state.Busy {
		// Освобождает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
		s.mu.Unlock()
		// Отправляет клиенту ошибку:  "Connect first and wait for the current turn", 409. Последующий return прекращает обработку.
		http.Error(w, "Connect first and wait for the current turn", 409)
		return
	}
	// Помечает сервис занятым, запрещая второй параллельный запрос к тому же workspace.
	s.state.Busy = true
	// Запоминаем цель до turn/start: уведомления могут прийти раньше HTTP-ответа.
	s.pendingVersion = resume
	if req.VersionAction != nil {
		var target struct {
			Version    string                            `json:"version"`
			Owner      *componentbuilder.PlacementTarget `json:"owner"`
			RouteOwner *routeOwner                       `json:"routeOwner"`
		}
		_ = json.Unmarshal(updatedContext, &target)
		s.pendingVersion = &versionPublication{OperationID: req.VersionAction.OperationID, ComponentID: req.VersionAction.ComponentID, Version: target.Version, Context: updatedContext}
		s.pendingVersion.SourceVersion = req.VersionAction.SourceVersion
		s.pendingVersion.Kind = req.VersionAction.Kind
		s.pendingVersion.EntityID = req.VersionAction.EntityID
		s.pendingVersion.RouteOwner = target.RouteOwner
		if req.VersionAction.Kind != "page" {
			s.pendingVersion.Placement = target.Owner
		}
	}
	if s.pendingVersion != nil {
		s.pendingVersion.Context = updatedContext
		s.pendingVersion.Prompt = prepared.Prompt
		s.pendingVersion.Files = prepared.Files
		s.draftVersion = s.pendingVersion
		s.state.PreparedVersion = s.pendingVersion
	}
	// Очищает предыдущую отображаемую ошибку.
	s.state.Error = ""
	// Увеличивает счётчик сообщений пользователя для уникального id в UI.
	s.sequence++
	// Сразу добавляет запрос пользователя в видимую историю, пока агент ещё не ответил.
	s.state.Messages = append(s.state.Messages, Message{fmt.Sprintf("user-%d", s.sequence), "user", req.Text})
	s.state.Context = append(json.RawMessage(nil), updatedContext...)
	s.checkpointChatLocked()
	// Получает клиент и беседу для отправки очередного turn.
	c, thread := s.client, s.state.ThreadID
	// Освобождает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Unlock()
	// Ограничивает ожидание ответа turn/start 30 секундами. Это НЕ максимальное время работы агента; Background не отменяется при закрытии вкладки.
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	// Планирует освобождение ресурсов контекста/таймера при выходе из функции; не отменяет его немедленно.
	defer cancel()
	// Передаёт пользовательский текст в существующую беседу. Пустой text_elements означает отсутствие дополнительных разметочных элементов ввода.
	turnInput := []map[string]any{{"type": "text", "text": input, "text_elements": []any{}}}
	for _, file := range prepared.Files {
		if file.ID == "image" {
			turnInput = append(turnInput, map[string]any{"type": "localImage", "path": file.Path})
		}
	}
	err = c.call(ctx, "turn/start", map[string]any{"threadId": thread, "input": turnInput}, nil)
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		// Проверяет таймаут: неизвестно, принял ли Codex задачу. Поэтому процесс останавливается, чтобы не запускать дубликаты.
		if errors.Is(err, context.DeadlineExceeded) {
			// Завершает транспортный процесс, если продолжение работы не имеет смысла.
			c.close()
		}
		// Захватывает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
		s.mu.Lock()
		// Разрешает отправку следующего сообщения.
		s.state.Busy = false
		// Сохраняет конкретную ошибку в состоянии UI.
		s.state.Error = err.Error()
		s.pendingVersion = nil
		// Освобождает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
		s.mu.Unlock()
		// Отправляет клиенту ошибку:  err.Error(), 502. Последующий return прекращает обработку.
		http.Error(w, err.Error(), 502)
		return
	}
	// Возвращает {"ok":true}; подробное состояние UI получает отдельным GET state.
	if req.VersionAction != nil || resume != nil {
		respond(w, map[string]any{"ok": true, "context": updatedContext})
	} else {
		respond(w, map[string]bool{"ok": true})
	}
}

// approve — Отвечает на один ожидающий запрос разрешения.
func (s *Service) approve(w http.ResponseWriter, r *http.Request) {
	// Создаёт локальную структуру допустимых полей HTTP-запроса; лишние настройки CLI из браузера не используются.
	var req struct {
		// Идентификатор сообщения/запроса; используется для сопоставления, а не как текст пользователя. Тег json определяет имя поля в JSON, а не в Go.
		ID string `json:"id"`
		// Решение о разрешении: accept или decline. Тег json определяет имя поля в JSON, а не в Go.
		Decision string `json:"decision"`
	}
	// Принимает только корректный JSON и два решения: разрешить один раз или отказать. acceptForSession этим API не разрешён.
	if decode(w, r, &req) != nil || (req.Decision != "accept" && req.Decision != "decline") {
		// Отправляет клиенту ошибку:  "Invalid approval", 400. Последующий return прекращает обработку.
		http.Error(w, "Invalid approval", 400)
		return
	}
	// Захватывает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Lock()
	// Откладывает освобождение блокировку общего состояния. Это выполнится при выходе из функции.
	defer s.mu.Unlock()
	// Перебирает ожидающие разрешения, получая индекс и запись.
	for i, a := range s.state.Approvals {
		// Ищет реально ожидаемый запрос, а не принимает произвольный id от браузера.
		if a.ID == req.ID {
			// Отвечает на обратный запрос Codex с его исходным id; это ответ RPC, поэтому method отсутствует.
			if err := s.client.send(map[string]any{"id": json.RawMessage(a.ID), "result": map[string]string{"decision": req.Decision}}); err != nil {
				// Отправляет клиенту ошибку:  err.Error(), 502. Последующий return прекращает обработку.
				http.Error(w, err.Error(), 502)
				return
			}
			// Удаляет один элемент из slice, склеивая части до и после него.
			s.state.Approvals = append(s.state.Approvals[:i], s.state.Approvals[i+1:]...)
			// Возвращает {"ok":true}; подробное состояние UI получает отдельным GET state.
			respond(w, map[string]bool{"ok": true})
			return
		}
	}
	// Отправляет клиенту ошибку:  "Approval no longer pending", 404. Последующий return прекращает обработку.
	http.Error(w, "Approval no longer pending", 404)
}

// decode — Разбирает ограниченное по размеру HTTP-тело.
func decode(w http.ResponseWriter, r *http.Request, v any) error {
	// Разбирает JSON с ограничением тела 32 KiB; v должен быть указателем на структуру.
	return json.NewDecoder(http.MaxBytesReader(w, r.Body, 32*1024)).Decode(v)
}

// respond — Пишет JSON и запрещает кэширование.
func respond(w http.ResponseWriter, v any) {
	// Сообщает клиенту, что ответ имеет формат JSON.
	w.Header().Set("Content-Type", "application/json")
	// Запрещает кэширование состояния агента браузером/прокси.
	w.Header().Set("Cache-Control", "no-store")
	// Записывает JSON-ответ. Ошибка записи, например при закрытии вкладки, здесь игнорируется.
	_ = json.NewEncoder(w).Encode(v)
}

// Register — Публичная точка регистрации маршрутов; делегирует работу внутреннему методу routes.
func (s *Service) Register(mux *http.ServeMux) { s.routes(mux) }

// ensureClient запускает только транспорт и handshake, без беседы или запроса модели.
// Вызывающий код держит connectMu.
func (s *Service) ensureClient(ctx context.Context, c *client) (*client, error) {
	// После неудачного ранее созданного клиента требуется перезапуск Go, а не скрытая замена сессии.
	if c != nil {
		// Возвращает понятное требование перезапуска: reconnect/resume в этом прототипе отсутствует.
		return c, nil
	}
	// Запускает транспорт и передаёт callbacks: события и обработчик завершения процесса.
	c, err := startClient(s.binary, s.workspace, s.event, func(err error) {
		// Захватывает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
		s.mu.Lock()
		// Откладывает освобождение блокировку общего состояния. Это выполнится при выходе из функции.
		defer s.mu.Unlock()
		// Помечает потерю соединения с дочерним Codex.
		s.state.Connected = false
		// Разрешает отправку следующего сообщения.
		s.state.Busy = false
		// Убирает запросы разрешений, которые больше не относятся к активной задаче.
		s.state.Approvals = []Approval{}
		// Записывает базовое сообщение об остановке процесса.
		s.state.Error = "Codex app-server stopped"
		// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
		if err != nil {
			// Дополняет сообщение конкретной причиной завершения процесса.
			s.state.Error += ": " + err.Error()
		}
	}, s.home)
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		// Оборачивает ошибку старта, подсказывая проверить путь к CLI.
		return nil, fmt.Errorf("start Codex (check CODEX_BIN): %w", err)
	}
	// Захватывает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Lock()
	// Сохраняет запущенный транспорт в сервисе для последующих HTTP-запросов.
	s.client = c
	// Освобождает блокировку общего состояния. Остальные goroutine используют тот же mutex для согласованного доступа.
	s.mu.Unlock()
	// Представляет приложение Codex и ждёт ответа на initialize. Здесь ещё нет запроса модели.
	if err = c.call(ctx, "initialize", map[string]any{"clientInfo": map[string]string{"name": "mitoderm_editor", "title": "Mitoderm Editor", "version": "0.1.0"}}, nil); err != nil {
		// Завершает транспортный процесс, если продолжение работы не имеет смысла.
		c.close()
		return nil, err
	}
	// Отправляет подтверждение готовности клиента без id, то есть без ожидания отдельного ответа.
	if err = c.send(map[string]any{"method": "initialized", "params": map[string]any{}}); err != nil {
		// Завершает транспортный процесс, если продолжение работы не имеет смысла.
		c.close()
		return nil, err
	}

	return c, nil
}
