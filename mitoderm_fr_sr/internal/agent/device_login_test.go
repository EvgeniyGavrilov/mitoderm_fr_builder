package agent

import "testing"

func TestDeviceLoginNormalization(t *testing.T) {
	login := Login{ID: "device", VerificationURL: "https://auth.openai.com/codex/device", UserCode: "ABCD-EFGH"}
	login.normalize()
	if login.URL != login.VerificationURL || login.UserCode != "ABCD-EFGH" {
		t.Fatal(login)
	}
	browser := Login{ID: "browser", URL: "https://auth.openai.com/authorize"}
	browser.normalize()
	if browser.URL != "https://auth.openai.com/authorize" || browser.UserCode != "" {
		t.Fatal(browser)
	}
}

func TestLoginMode(t *testing.T) {
	t.Setenv("MITODERM_CODEX_DEVICE_LOGIN", "")
	if loginType() != "chatgpt" {
		t.Fatal("local login changed")
	}
	t.Setenv("MITODERM_CODEX_DEVICE_LOGIN", "1")
	if loginType() != "chatgptDeviceCode" {
		t.Fatal("remote login needs device code")
	}
}
