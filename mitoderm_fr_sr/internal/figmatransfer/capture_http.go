package figmatransfer

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
)

func (h *Handler) createCapture(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 16<<10)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	var input CaptureRequest
	if err := decoder.Decode(&input); err != nil {
		h.captureProblem(w, captureError("invalid_capture", "Некорректный JSON захвата до 16 KiB", 400))
		return
	}
	if err := decoder.Decode(&struct{}{}); err != io.EOF {
		h.captureProblem(w, captureError("invalid_capture", "Ожидался один JSON объект", 400))
		return
	}
	snapshot, created, err := h.service.CaptureElement(r.Context(), input)
	if err != nil {
		h.captureProblem(w, err)
		return
	}
	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}
	w.Header().Set("Location", "snapshots/"+snapshot.SnapshotID)
	writeJSON(w, status, snapshot)
}

func (h *Handler) readSnapshot(w http.ResponseWriter, r *http.Request) {
	snapshot, err := h.service.ReadSnapshot(r.PathValue("snapshotId"))
	if err != nil {
		h.captureProblem(w, err)
		return
	}
	writeJSON(w, http.StatusOK, snapshot)
}

func (h *Handler) captureProblem(w http.ResponseWriter, err error) {
	status := http.StatusInternalServerError
	body := ErrorBody{Code: "snapshot_store_failed", Message: "Не удалось прочитать или сохранить снимок", Retryable: true}
	var problem *importError
	if errors.As(err, &problem) {
		status = problem.status
		body = ErrorBody{Code: problem.code, Message: problem.message, Retryable: status == 429 || status >= 500}
	} else if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
		status = http.StatusRequestTimeout
		body = ErrorBody{Code: "capture_cancelled", Message: "Захват прерван", Retryable: true}
	}
	writeJSON(w, status, ErrorResponse{Error: body})
}
