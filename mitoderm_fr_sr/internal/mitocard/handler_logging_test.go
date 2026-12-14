package mitocard

import (
	"bytes"
	"context"
	"errors"
	"log"
	"net/http"
	"strings"
	"testing"
)

func TestDeliveryFailureLogsErrorWithoutExposingItToVisitor(t *testing.T) {
	var logs bytes.Buffer
	previous := log.Writer()
	log.SetOutput(&logs)
	t.Cleanup(func() { log.SetOutput(previous) })
	handler := NewHandler(func(context.Context, Application) error {
		return errors.New("smtp authentication failed")
	})
	response := request(handler, validApplication())
	if response.Code != http.StatusServiceUnavailable {
		t.Fatalf("status %d: %s", response.Code, response.Body)
	}
	if strings.Contains(response.Body.String(), "smtp authentication failed") {
		t.Fatal("SMTP error leaked to visitor")
	}
	if !strings.Contains(logs.String(), "MitoCard delivery failed: smtp authentication failed") {
		t.Fatalf("diagnostic log is missing: %s", logs.String())
	}
}
