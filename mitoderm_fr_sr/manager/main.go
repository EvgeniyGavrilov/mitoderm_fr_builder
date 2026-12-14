// Command manager запускает локальный HTTP-сервис Mitoderm.
// Настройка запуска и документация доступны через make help.
package main

// Начинает список импортов. Импорты дают доступ к пакетам, но не запускают Codex.
import (
	// Импорт: Контексты отмены и ограничения времени ожидания.
	"context"
	// Импорт: Разбор и формирование JSON для HTTP и Codex.
	"mitoderm.local/service/internal/entityversion"
	// Импорт: Форматирование строк и сообщений об ошибках.
	"fmt"
	// Импорт: Сообщения в терминал и аварийное завершение.
	"log"
	// Импорт: Наш пакет управления Codex.
	"mitoderm.local/service/internal/agent"
	"mitoderm.local/service/internal/agentcontext"
	"mitoderm.local/service/internal/componentbuilder"
	"mitoderm.local/service/internal/componentlighting"
	"mitoderm.local/service/internal/componentscene"
	"mitoderm.local/service/internal/componenttextlighting"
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
	"strconv"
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
	address, err := gatewayAddress(os.Getenv("PORT"))
	if err != nil {
		log.Fatal(err)
	}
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
	versionStore := entityversion.New(workspace)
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
	pageContextHandler := agentcontext.NewPageHandler(workspace)
	contextWorkspace, err := newContextWorkspaceProxy()
	if err != nil {
		log.Fatal(err)
	}
	figmaTransfer, err := newFigmaTransferProxy()
	if err != nil {
		log.Fatal(err)
	}
	// Контекст версии доступен только авторизованному локальному редактору.
	mux.Handle("/api/components/agent-context", localAgentOnly(authorization.RequireEditor(contextHandler)))
	mux.Handle("/api/context-workspace/", localAgentOnly(authorization.RequireEditor(contextWorkspace)))
	mux.Handle("/api/figma-transfer/", localAgentOnly(authorization.RequireEditor(figmaTransfer)))
	mux.Handle("/api/components/scene", localAgentOnly(authorization.RequireEditor(componentscene.NewHandler(workspace))))
	registerComponentAreas(mux, workspace, authorization)
	registerTranslationOverrides(mux, workspace, authorization)
	mux.Handle("/api/components/scene/video", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(componentscene.NewHandler(workspace).UploadVideo))))
	mux.Handle("/api/components/lighting", localAgentOnly(authorization.RequireEditor(componentlighting.NewHandler(workspace))))
	mux.Handle("/api/components/text-lighting", localAgentOnly(authorization.RequireEditor(componenttextlighting.NewHandler(workspace))))
	// Редактирование карты использует ту же JWT-защиту, что инструменты компонентов.
	routingHandler := routing.NewHandler(workspace)
	mux.Handle("/api/routes", localAgentOnly(authorization.RequireEditor(routingHandler)))
	builder := componentbuilder.NewHandler(workspace)
	mux.Handle("/api/component-builder", localAgentOnly(authorization.RequireEditor(builder)))
	// Тот же экземпляр сериализует создание и переименование из HTTP.
	mux.Handle("/api/components/placements/version", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(builder.ActivatePlacementHTTP))))
	mux.Handle("/api/components/placements", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(builder.PlacementHTTP))))
	registerSceneNavTarget(mux, builder, authorization)
	registerMovePlacement(mux, builder, authorization)
	mux.Handle("/api/pages/agent-context", localAgentOnly(authorization.RequireEditor(pageContextHandler)))
	mux.Handle("/api/pages/versions/prepare", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(builder.NextPageVersionHTTP))))
	mux.Handle("/api/routes/page", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(routingHandler.AssignPageHTTP))))
	mux.Handle("/api/components/versions/prepare", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(builder.PrepareVersionHTTP))))
	mux.Handle("/api/components/rename", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(builder.RenameHTTP))))
	mux.Handle("/api/components/delete", localAgentOnly(authorization.RequireEditor(http.HandlerFunc(builder.DeleteHTTP))))
	// Запросы агента требуют локального адреса, действующего JWT редактора и JSON в POST.
	mux.Handle("/api/agent/", localAgentOnly(requiredJSON(authorization.RequireEditor(codex))))
	registerMitoCard(mux)

	// Начинает регистрацию HTTP-обработчика; ниже переданы метод/путь и функция.
	mux.Handle(
		// Регистрируемый метод и путь существующего API сохранения выбранной версии.
		"PATCH /api/component-version",
		// Объявляет HTTP-обработчик: r содержит запрос браузера, w используется для записи ответа.
		authorization.RequireEditor(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			// Передаёт запрос существующей функции записи component-versions.json; это не вызов агента.
			versionStore.RecommendHTTP(w, r)
		})),
	)

	// Выводит адрес и рабочую папку в терминал. Сообщение печатается до фактического открытия порта.
	fmt.Println("Manager listening on http://"+address+"; frontend:", workspace)
	// Создаёт контекст, который отменится по Ctrl+C или SIGTERM. Он нужен для остановки HTTP-сервера.
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	// Освобождает подписку на системные сигналы при завершении main.
	defer stop()
	// Gateway всегда слушает loopback; PORT позволяет запускать отдельную dev-связку.
	server := &http.Server{Addr: address, Handler: mux, ReadHeaderTimeout: 5 * time.Second}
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

func gatewayAddress(port string) (string, error) {
	if port == "" {
		port = "8080"
	}
	number, err := strconv.Atoi(port)
	if err != nil || number < 1 || number > 65535 {
		return "", fmt.Errorf("PORT must be between 1 and 65535")
	}
	return net.JoinHostPort("127.0.0.1", strconv.Itoa(number)), nil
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

// requiredJSON ограничивает JSON-маршруты. Бинарные uploads регистрируются без этого фильтра,
// чтобы обработчик мог читать application/octet-stream.
func requiredJSON(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost && !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
			http.Error(w, "JSON required", http.StatusUnsupportedMediaType)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// localAgentOnly — проверяет, что запрос пришёл с локального host/origin.
func localAgentOnly(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		host, _, err := net.SplitHostPort(r.Host)
		if err != nil {
			host = r.Host
		}
		if host != "localhost" && host != "127.0.0.1" && host != "::1" {
			http.Error(w, "Local host required", http.StatusForbidden)
			return
		}
		origin := r.Header.Get("Origin")
		if origin != "" {
			u, err := url.Parse(origin)
			if err != nil || (u.Scheme != "http" && u.Scheme != "https") || (u.Hostname() != "localhost" && u.Hostname() != "127.0.0.1" && u.Hostname() != "::1") {
				http.Error(w, "Local origin required", http.StatusForbidden)
				return
			}
		}
		if r.Header.Get("Sec-Fetch-Site") == "cross-site" {
			http.Error(w, "Cross-site request denied", http.StatusForbidden)
			return
		}
		next.ServeHTTP(w, r)
	})
}
