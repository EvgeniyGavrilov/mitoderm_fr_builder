package mitocard

import (
	"context"
	"crypto/tls"
	"fmt"
	"mime"
	"net"
	"net/mail"
	"net/smtp"
	"os"
	"strconv"
	"strings"
	"time"
)

type SMTPSender struct {
	host      string
	port      string
	username  string
	password  string
	recipient string
}

func NewSMTPSenderFromEnv() (*SMTPSender, error) {
	sender := &SMTPSender{
		host:      strings.TrimSpace(os.Getenv("MITOCARD_SMTP_HOST")),
		port:      strings.TrimSpace(os.Getenv("MITOCARD_SMTP_PORT")),
		username:  strings.TrimSpace(os.Getenv("MITOCARD_SMTP_USERNAME")),
		password:  strings.TrimSpace(os.Getenv("MITOCARD_SMTP_PASSWORD")),
		recipient: strings.TrimSpace(os.Getenv("MITOCARD_FORM_RECIPIENT")),
	}
	if sender.host == "" {
		sender.host = "smtp.gmail.com"
	}
	if sender.port == "" {
		sender.port = "587"
	}
	if sender.recipient == "" {
		sender.recipient = sender.username
	}
	if sender.username == "" || sender.password == "" {
		return nil, fmt.Errorf("MitoCard SMTP credentials are required")
	}
	for _, value := range []string{sender.username, sender.recipient} {
		address, err := mail.ParseAddress(value)
		if err != nil || address.Name != "" || address.Address != value {
			return nil, fmt.Errorf("MitoCard email configuration is invalid")
		}
	}
	port, err := strconv.Atoi(sender.port)
	if err != nil || port < 1 || port > 65535 {
		return nil, fmt.Errorf("MitoCard SMTP port is invalid")
	}
	if strings.ContainsAny(sender.host, "/\x00\r\n") {
		return nil, fmt.Errorf("MitoCard SMTP host is invalid")
	}
	return sender, nil
}

func (sender *SMTPSender) Send(ctx context.Context, application Application) error {
	deadline := time.Now().Add(20 * time.Second)
	if value, ok := ctx.Deadline(); ok && value.Before(deadline) {
		deadline = value
	}
	connection, err := (&net.Dialer{Timeout: 10 * time.Second}).DialContext(ctx, "tcp", net.JoinHostPort(sender.host, sender.port))
	if err != nil {
		return err
	}
	stopCancel := context.AfterFunc(ctx, func() { _ = connection.Close() })
	defer stopCancel()
	defer connection.Close()
	if err := connection.SetDeadline(deadline); err != nil {
		return err
	}
	client, err := smtp.NewClient(connection, sender.host)
	if err != nil {
		return err
	}
	defer client.Close()
	if err := client.StartTLS(&tls.Config{ServerName: sender.host, MinVersion: tls.VersionTLS12}); err != nil {
		return err
	}
	if err := client.Auth(smtp.PlainAuth("", sender.username, sender.password, sender.host)); err != nil {
		return err
	}
	if err := client.Mail(sender.username); err != nil {
		return err
	}
	if err := client.Rcpt(sender.recipient); err != nil {
		return err
	}
	writer, err := client.Data()
	if err != nil {
		return err
	}
	if _, err := writer.Write(sender.message(application)); err != nil {
		_ = writer.Close()
		return err
	}
	if err := writer.Close(); err != nil {
		return err
	}
	return client.Quit()
}

func (sender *SMTPSender) message(application Application) []byte {
	var message strings.Builder
	from := mail.Address{Name: "MitoCard", Address: sender.username}
	recipient := mail.Address{Address: sender.recipient}
	replyTo := mail.Address{Address: application.Email}
	fmt.Fprintf(&message, "From: %s\r\nTo: %s\r\nReply-To: %s\r\n", from.String(), recipient.String(), replyTo.String())
	fmt.Fprintf(&message, "Subject: %s\r\n", mime.QEncoding.Encode("UTF-8", "Новая заявка MitoCard"))
	message.WriteString("MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n")
	message.WriteString("Новая заявка на регистрацию MitoCard\n\n")
	for _, field := range []struct{ label, value string }{
		{"Имя", application.FirstName}, {"Фамилия", application.LastName}, {"Телефон", application.Phone},
		{"Email", application.Email}, {"Дата рождения", application.Birth}, {"Клиника", application.Clinic},
		{"Ссылка", application.Social}, {"Адрес доставки", application.Address},
	} {
		fmt.Fprintf(&message, "%s: %s\n", field.label, field.value)
	}
	fmt.Fprintf(&message, "Согласие с условиями клуба: %t\n", application.Consent)
	fmt.Fprintf(&message, "Согласие на новости и предложения: %t\n", application.Marketing)
	fmt.Fprintf(&message, "Отправлено (UTC): %s\n", time.Now().UTC().Format(time.RFC3339))
	return []byte(message.String())
}
