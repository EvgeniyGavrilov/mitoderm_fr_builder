package figmatransfer

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
)

func (h *Handler) registerProject(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 16<<10)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	var input RegisterProjectRequest
	if err := decoder.Decode(&input); err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			h.projectProblem(w, projectError("project_limit", "Запрос регистрации превышает 16 KiB", 413))
		} else {
			h.projectProblem(w, projectError("invalid_project", "Некорректный JSON регистрации проекта", 400))
		}
		return
	}
	if err := decoder.Decode(&struct{}{}); err != io.EOF {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			h.projectProblem(w, projectError("project_limit", "Запрос регистрации превышает 16 KiB", 413))
		} else {
			h.projectProblem(w, projectError("invalid_project", "Ожидался один JSON объект", 400))
		}
		return
	}
	project, created, err := h.service.RegisterProject(r.Context(), input)
	if err != nil {
		h.projectProblem(w, err)
		return
	}
	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}
	// A relative location also resolves under the Gateway's /api/figma-transfer prefix.
	w.Header().Set("Location", "projects/"+project.ProjectID)
	writeJSON(w, status, project)
}

func (h *Handler) listProjects(w http.ResponseWriter, _ *http.Request) {
	projects, err := h.service.ListProjects()
	if err != nil {
		h.projectProblem(w, err)
		return
	}
	writeJSON(w, http.StatusOK, struct {
		Projects []SourceProject `json:"projects"`
	}{projects})
}

func (h *Handler) readProject(w http.ResponseWriter, r *http.Request) {
	project, err := h.service.ReadProject(r.PathValue("projectId"))
	if err != nil {
		h.projectProblem(w, err)
		return
	}
	writeJSON(w, http.StatusOK, project)
}

func (h *Handler) projectProblem(w http.ResponseWriter, err error) {
	status := http.StatusInternalServerError
	body := ErrorBody{Code: "project_store_failed", Message: "Не удалось прочитать или сохранить реестр проектов", Retryable: true}
	var problem *importError
	if errors.As(err, &problem) {
		status = problem.status
		body = ErrorBody{Code: problem.code, Message: problem.message, Retryable: status == 429 || status >= 500}
	} else if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
		status = http.StatusRequestTimeout
		body = ErrorBody{Code: "project_request_cancelled", Message: "Регистрация прервана", Retryable: true}
	}
	writeJSON(w, status, ErrorResponse{Error: body})
}
