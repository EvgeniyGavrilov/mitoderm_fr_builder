package mitocard

import (
	"strings"
	"testing"
)

func TestSMTPConfigurationFromEnv(t *testing.T) {
	t.Setenv("MITOCARD_SMTP_HOST", "smtp.gmail.com")
	t.Setenv("MITOCARD_SMTP_PORT", "587")
	t.Setenv("MITOCARD_SMTP_USERNAME", "Ilonashpektor@gmail.com")
	t.Setenv("MITOCARD_SMTP_PASSWORD", "app-password")
	t.Setenv("MITOCARD_FORM_RECIPIENT", "Ilonashpektor@gmail.com")
	sender, err := NewSMTPSenderFromEnv()
	if err != nil {
		t.Fatal(err)
	}
	if sender.host != "smtp.gmail.com" || sender.port != "587" || sender.recipient != "Ilonashpektor@gmail.com" {
		t.Fatalf("configuration: %+v", sender)
	}
	message := string(sender.message(validApplication()))
	for _, expected := range []string{"To: <Ilonashpektor@gmail.com>", "Reply-To: <anna@example.com>", "Имя: Анна", "Согласие с условиями клуба: true", "Согласие на новости и предложения: true"} {
		if !strings.Contains(message, expected) {
			t.Errorf("message does not contain %q", expected)
		}
	}
	if strings.Contains(message, "app-password") {
		t.Fatal("SMTP password leaked into message")
	}
}

func TestSMTPConfigurationRequired(t *testing.T) {
	for _, key := range []string{"MITOCARD_SMTP_HOST", "MITOCARD_SMTP_PORT", "MITOCARD_SMTP_USERNAME", "MITOCARD_SMTP_PASSWORD", "MITOCARD_FORM_RECIPIENT"} {
		t.Setenv(key, "")
	}
	if _, err := NewSMTPSenderFromEnv(); err == nil {
		t.Fatal("accepted missing SMTP credentials")
	}
}
