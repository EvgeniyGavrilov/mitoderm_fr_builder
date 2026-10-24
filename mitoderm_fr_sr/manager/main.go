// Command manager запускает локальный HTTP-сервис Mitoderm.
// Настройка запуска и документация доступны через make help.
package main

// Начинает список импортов. Импорты дают доступ к пакетам, но не запускают Codex.
import (
	// Импорт: Контексты отмены и ограничения времени ожидания.
	"context"
	// Импорт: Разбор и формирование JSON для HTTP и Codex.
	"encoding/json"
	// Импорт: Форматирование строк и сообщений об ошибках.
	"fmt"
	// Импорт: Сообщения в терминал и аварийное завершение.
	"log"
	// Импорт: Наш пакет управления Codex.
	"mitoderm.local/service/internal/agent"
	"mitoderm.local/service/internal/agentcontext"
	"mitoderm.local/service/internal/componentbuilder"
	"mitoderm.local/service/internal/routing"
	// JWT и локальное хранилище пользователей.
	"mitoderm.local/service/internal/auth"
	// Импорт: Разбор Host и порта.
	"net"
	// Импорт: HTTP-сервер, обработчики, запросы и коды статуса.
	"net/http"
	// Импорт: Разбор Origin как URL.
	"net/url"
	// Импорт: Файлы, окружение, stdin/stdout, системные сигналы.
	"os"
	// Импорт: Запуск внешнего процесса Codex или Git.
	"os/exec"
	// Импорт: Преобразование системного сигнала в отмену контекста.
	"os/signal"
	// Импорт: Построение и нормализация путей файловой системы.
	"path/filepath"
	// Импорт: Проверки и преобразования строк.
	"strings"
	// Импорт: Константы сигналов ОС, здесь SIGTERM.
	"syscall"
	// Импорт: Длительности таймаутов.
	"time"
)

// UpdateVersionRequest — JSON-тело существующего API сохранения версии компонента.
type UpdateVersionRequest struct {
	// Имя компонента в запросе сохранения версии. Тег json определяет имя поля в JSON, а не в Go.
	Component string `json:"component"`
	// Версия компонента в запросе сохранения. Тег json определяет имя поля в JSON, а не в Go.
	Version string `json:"version"`
}

// main — Вход в Go-программу: настраивает маршруты и запускает сервер.
func main() {
	// Создаёт локальную имитацию БД с тестовым пользователем; вход выполняется через frontend.
	users, err := auth.NewLocalUsers()
	if err != nil {
		log.Fatal(err)
	}
	// Один сервис проверяет JWT для всех защищённых маршрутов.
	authorization, err := auth.New(users)
	if err != nil {
		log.Fatal(err)
	}
	// Определяет абсолютный путь frontend для процесса Codex.
	workspace, err := frontendRoot()
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		// Печатает причину ошибки и завершает программу с ненулевым кодом. После log.Fatal отложенные defer не выполняются.
		log.Fatal(err)
	}
	// Собирает путь к JSON со значениями версий компонентов для существующего PATCH endpoint.
	configPath := filepath.Join(workspace, "src", "app", "versioning", "component-versions.json")
	// Читает необязательную переменную окружения с путём к исполняемому файлу Codex. Это путь, не API-ключ.
	binary := os.Getenv("CODEX_BIN")
	// Проверяет, задан ли CODEX_BIN. При пустом значении используется установка проекта.
	if binary == "" {
		// Бинарник установлен рядом с приложениями и не зависит от расширения IDE.
		binary = filepath.Join(filepath.Dir(workspace), "agents", "node_modules", ".bin", "codex")
	}
	// Создаёт состояние Go-сервиса агента. Дочерний процесс здесь ещё не запускается.
	codex := agent.NewUsers(workspace, binary, filepath.Join(filepath.Dir(workspace), "agent-data"))
	// Планирует завершение дочернего Codex при выходе из main.
	defer codex.Close()

	// Создаёт HTTP-маршрутизатор: он выбирает обработчик по методу и пути запроса.
	mux := http.NewServeMux()
	// Регистрирует вход и проверку права редактирования.
	authorization.Register(mux)
	contextHandler := agentcontext.NewHandler(workspace)
	// Контекст версии доступен только авторизованному локальному редактору.
	mux.Handle("/api/components/agent-context", localAgentOnly(authorization.RequireEditor(contextHandler)))
	// Редактирование карты использует ту же JWT-защиту, что инструменты компонентов.
	mux.Handle("/api/routes", localAgentOnly(authorization.RequireEditor(routing.NewHandler(workspace))))
	builder := componentbuilder.NewHandler(workspace)
	mux.Handle("/api/component-builder", localAgentOnly(authorization.RequireEditor(builder)))
	// Тот же экземпляр сериализует создание и переименование из HTTP.
	mux.Handle("/api/components/placements/version", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(builder.ActivatePlacementHTTP))))
	mux.Handle("/api/components/versions/prepare", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(builder.PrepareVersionHTTP))))
	mux.Handle("/api/components/rename", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(builder.RenameHTTP))))
	mux.Handle("/api/components/delete", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(builder.DeleteHTTP))))
	// Запросы агента требуют локального адреса и действующего JWT редактора.
	mux.Handle("/api/agent/", localAgentOnly(authorization.RequireEditor(codex)))

	// Начинает регистрацию HTTP-обработчика; ниже переданы метод/путь и функция.
	mux.Handle(
		// Регистрируемый метод и путь существующего API сохранения выбранной версии.
		"PATCH /api/component-version",
		// Объявляет HTTP-обработчик: r содержит запрос браузера, w используется для записи ответа.
		authorization.RequireEditor(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			// Передаёт запрос существующей функции записи component-versions.json; это не вызов агента.
			updateComponentVersion(w, r, configPath)
		})),
	)

	// Выводит адрес и рабочую папку в терминал. Сообщение печатается до фактического открытия порта.
	fmt.Println("Manager listening on http://localhost:8080; frontend:", workspace)
	// Создаёт контекст, который отменится по Ctrl+C или SIGTERM. Он нужен для остановки HTTP-сервера.
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	// Освобождает подписку на системные сигналы при завершении main.
	defer stop()
	// Настраивает сервер только на localhost:8080, задаёт маршрутизатор и 5 секунд на чтение заголовков запроса.
	server := &http.Server{Addr: "localhost:8080", Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	// Начинает отдельную goroutine: она будет работать параллельно с вызывающим кодом.
	go func() {
		// Блокирует эту goroutine до отмены контекста; основной HTTP-сервер при этом продолжает работать.
		<-ctx.Done()
		// Выделяет до 5 секунд для штатного завершения активных HTTP-запросов.
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		// Планирует освобождение ресурсов контекста/таймера при выходе из функции; не отменяет его немедленно.
		defer cancel()
		// Прекращает приём запросов и ждёт текущие в пределах таймаута. Ошибка намеренно не сохраняется.
		_ = server.Shutdown(shutdown)
	}()
	// Запускает HTTP-сервер и ждёт его остановки. Штатное закрытие не считается аварией.
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		// Выводит ошибку сервера, но не вызывает os.Exit: defer в main ещё выполнятся.
		log.Print(err)
	}

}

// updateComponentVersion — Существующий обработчик сохранения версии в JSON; работает независимо от Codex.
func updateComponentVersion(
	// Продолжение объявления функции: writer ответа, указатель запроса, путь конфигурации либо начало тела.
	w http.ResponseWriter,
	// Продолжение объявления функции: writer ответа, указатель запроса, путь конфигурации либо начало тела.
	r *http.Request,
	// Продолжение объявления функции: writer ответа, указатель запроса, путь конфигурации либо начало тела.
	configPath string,
) {
	// Выделяет структуру для JSON-полей component и version.
	var request UpdateVersionRequest

	// Читает JSON тела PATCH-запроса в request. Некорректный JSON направляет выполнение в ветку ошибки.
	if err := json.NewDecoder(r.Body).Decode(&request); err != nil {
		// Начинает отправку текстовой HTTP-ошибки; ниже идут response writer, сообщение и статус.
		http.Error(
			// Передаёт writer HTTP-ответа в вызов http.Error.
			w,
			// Текст аргумента текущего вызова: "invalid request body",. Он будет использован в сообщении клиенту или как аргумент команды.
			"invalid request body",
			// HTTP-код ошибки: 400 — неверный запрос
			http.StatusBadRequest,
		)
		return
	}

	// Читает текущий JSON версий с диска целиком.
	data, err := os.ReadFile(configPath)
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		// Начинает отправку текстовой HTTP-ошибки; ниже идут response writer, сообщение и статус.
		http.Error(
			// Передаёт writer HTTP-ответа в вызов http.Error.
			w,
			// Текст аргумента текущего вызова: "failed to read config",. Он будет использован в сообщении клиенту или как аргумент команды.
			"failed to read config",
			// HTTP-код ошибки: 500 — ошибка сервера/файла
			http.StatusInternalServerError,
		)
		return
	}

	// Объявляет map: имя компонента → строка версии.
	var versions map[string]string

	// Разбирает прочитанный JSON в map; ошибка означает повреждённый или несовместимый файл.
	if err := json.Unmarshal(data, &versions); err != nil {
		// Начинает отправку текстовой HTTP-ошибки; ниже идут response writer, сообщение и статус.
		http.Error(
			// Передаёт writer HTTP-ответа в вызов http.Error.
			w,
			// Текст аргумента текущего вызова: "failed to parse config",. Он будет использован в сообщении клиенту или как аргумент команды.
			"failed to parse config",
			// HTTP-код ошибки: 500 — ошибка сервера/файла
			http.StatusInternalServerError,
		)
		return
	}

	// Проверяет, что компонент уже есть в конфигурации; неизвестный компонент нельзя добавить этим endpoint-ом.
	if _, exists := versions[request.Component]; !exists {
		// Начинает отправку текстовой HTTP-ошибки; ниже идут response writer, сообщение и статус.
		http.Error(
			// Передаёт writer HTTP-ответа в вызов http.Error.
			w,
			// Текст аргумента текущего вызова: "component not found",. Он будет использован в сообщении клиенту или как аргумент команды.
			"component not found",
			// HTTP-код ошибки: 404 — компонент отсутствует
			http.StatusNotFound,
		)
		return
	}

	// Меняет значение версии в памяти. Файл ещё не записан.
	versions[request.Component] = request.Version

	// Кодирует обновлённую map в форматированный JSON с отступом в два пробела.
	updatedData, err := json.MarshalIndent(versions, "", "  ")
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		// Начинает отправку текстовой HTTP-ошибки; ниже идут response writer, сообщение и статус.
		http.Error(
			// Передаёт writer HTTP-ответа в вызов http.Error.
			w,
			// Текст аргумента текущего вызова: "failed to encode config",. Он будет использован в сообщении клиенту или как аргумент команды.
			"failed to encode config",
			// HTTP-код ошибки: 500 — ошибка сервера/файла
			http.StatusInternalServerError,
		)
		return
	}

	// Добавляет завершающий перевод строки к JSON-файлу.
	updatedData = append(updatedData, '\n')

	// Перезаписывает файл. 0644 задаёт права при создании: владелец читает/пишет, остальные читают. Запись не атомарная.
	if err := os.WriteFile(configPath, updatedData, 0644); err != nil {
		// Начинает отправку текстовой HTTP-ошибки; ниже идут response writer, сообщение и статус.
		http.Error(
			// Передаёт writer HTTP-ответа в вызов http.Error.
			w,
			// Текст аргумента текущего вызова: "failed to write config",. Он будет использован в сообщении клиенту или как аргумент команды.
			"failed to write config",
			// HTTP-код ошибки: 500 — ошибка сервера/файла
			http.StatusInternalServerError,
		)
		return
	}

	// Сообщает клиенту, что ответ имеет формат JSON.
	w.Header().Set("Content-Type", "application/json")

	// Начинает запись JSON-ответа с сохранёнными component и version. Ошибка записи в этой старой функции не проверяется.
	json.NewEncoder(w).Encode(map[string]string{
		// В JSON-ответе возвращает имя компонента из запроса.
		"component": request.Component,
		// В JSON-ответе возвращает сохранённую строку версии.
		"version": request.Version,
	})
}

// findProjectRoot — Вспомогательный поиск корня Git. В текущем main не вызывается.
func findProjectRoot() (string, error) {
	// Начинает описание внешней команды; здесь это оставшийся вспомогательный вызов git, не Codex.
	cmd := exec.Command(
		// Имя программы для поиска корня Git-репозитория.
		"git",
		// Подкоманда Git, обрабатывающая сведения о репозитории.
		"rev-parse",
		// Просит Git вывести корень рабочей копии.
		"--show-toplevel",
	)

	// Запускает описанную команду и собирает её stdout; в отличие от exec.Command здесь процесс действительно выполняется.
	output, err := cmd.Output()
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		// Возвращает пустой путь и ошибку, сохраняя исходную ошибку через %w.
		return "", fmt.Errorf("find git root: %w", err)
	}

	// Преобразует вывод git в строку и удаляет завершающий перенос строки.
	return strings.TrimSpace(string(output)), nil
}

// frontendRoot — Ищет frontend по переменной окружения или родительским папкам.
func frontendRoot() (string, error) {
	// Проверяет явную настройку пути frontend; она имеет приоритет перед автоматическим поиском.
	if configured := os.Getenv("MITODERM_FRONTEND_DIR"); configured != "" {
		// Нормализует и проверяет явно указанный путь.
		return validateFrontend(configured)
	}
	// Узнаёт текущую папку Go-процесса, от которой начнётся поиск frontend.
	cwd, err := os.Getwd()
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		return "", err
	}
	// На каждой итерации поднимается на одну папку выше. Отсутствующее условие означает цикл до явного break.
	for base := cwd; ; base = filepath.Dir(base) {
		// Пробует найти каталог mitoderm_fr внутри очередной родительской папки.
		candidate := filepath.Join(base, "mitoderm_fr")
		// Принимает первый существующий frontend с package.json.
		if result, err := validateFrontend(candidate); err == nil {
			// Возвращает найденный путь без ошибки.
			return result, nil
		}
		// Проверяет, достигнут ли корень файловой системы: его родитель совпадает с ним самим.
		if filepath.Dir(base) == base {
			break
		}
	}
	// Объясняет, что автоматический поиск не удался и нужен явный путь.
	return "", fmt.Errorf("frontend not found; set MITODERM_FRONTEND_DIR")
}

// validateFrontend — Проверяет путь frontend по наличию package.json.
func validateFrontend(path string) (string, error) {
	// Преобразует путь в абсолютный относительно cwd Go-процесса.
	absolute, err := filepath.Abs(path)
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		return "", err
	}
	// Разрешает символические ссылки, чтобы рабочий путь указывал на реальную папку.
	absolute, err = filepath.EvalSymlinks(absolute)
	// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
	if err != nil {
		return "", err
	}
	// Проверяет наличие package.json. Его содержимое здесь не анализируется.
	_, err = os.Stat(filepath.Join(absolute, "package.json"))
	// Возвращает нормализованный путь вместе с результатом проверки файла.
	return absolute, err
}

// localAgentOnly — Оборачивает маршруты агента локальной проверкой HTTP-запроса.
func localAgentOnly(next http.Handler) http.Handler {
	// Возвращает HTTP middleware: функцию, которая проверит запрос перед вызовом следующего обработчика.
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Разделяет Host на имя и порт. Порт для этой проверки не нужен и помещается в _.
		host, _, err := net.SplitHostPort(r.Host)
		// Входит в обработку ошибки, если предыдущая операция вернула ненулевой error.
		if err != nil {
			// Если Host не удалось разделить, проверяет его как целую строку.
			host = r.Host
		}
		// Разрешает только имена/адреса локального интерфейса; неизвестный Host отклоняется.
		if host != "localhost" && host != "127.0.0.1" && host != "::1" {
			// Отправляет клиенту ошибку:  "Local host required", 403. Последующий return прекращает обработку.
			http.Error(w, "Local host required", 403)
			return
		}
		// Получает origin страницы, отправившей запрос; у терминального клиента заголовок может отсутствовать.
		origin := r.Header.Get("Origin")
		// Проверяет Origin только когда клиент его прислал.
		if origin != "" {
			// Разбирает Origin как URL, отдельно получая схему и hostname.
			u, err := url.Parse(origin)
			// Отклоняет невалидный URL, неподходящую схему или внешний hostname. Это локальный фильтр, не авторизация пользователей.
			if err != nil || (u.Scheme != "http" && u.Scheme != "https") || (u.Hostname() != "localhost" && u.Hostname() != "127.0.0.1" && u.Hostname() != "::1") {
				// Отправляет клиенту ошибку:  "Local origin required", 403. Последующий return прекращает обработку.
				http.Error(w, "Local origin required", 403)
				return
			}
		}
		// Отклоняет запрос, который браузер пометил как пришедший с другого сайта.
		if r.Header.Get("Sec-Fetch-Site") == "cross-site" {
			// Отправляет клиенту ошибку:  "Cross-site request denied", 403. Последующий return прекращает обработку.
			http.Error(w, "Cross-site request denied", 403)
			return
		}
		// Требует JSON у POST агента. Обычная HTML-форма с text/plain этот фильтр не пройдёт.
		if r.Method == "POST" && !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
			// Отправляет клиенту ошибку:  "JSON required", 415. Последующий return прекращает обработку.
			http.Error(w, "JSON required", 415)
			return
		}
		// После проверок передаёт запрос настоящему обработчику агента.
		next.ServeHTTP(w, r)
	})
}
