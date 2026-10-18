package agent

import (
	"bytes"
	"errors"
	"log"
	"strings"
	"testing"
	"time"
)

func TestFigmaDiagnosticsDoNotExposeSecrets(t *testing.T) {
	var output bytes.Buffer
	previous := log.Writer()
	log.SetOutput(&output)
	defer log.SetOutput(previous)
	for _, err := range []error{nil, errors.New("token=secret-value email=user@example.com https://figma.com/oauth?code=private")} {
		logFigmaResult("whoami", time.Now(), err)
	}
	value := output.String()
	for _, secret := range []string{"secret-value", "user@example.com", "https://", "private"} {
		if strings.Contains(value, secret) {
			t.Fatal("diagnostics leaked private data")
		}
	}
	if !strings.Contains(value, "[figma]") || !strings.Contains(value, "error_type=") || !strings.Contains(value, "result=ok") {
		t.Fatal(value)
	}
}
