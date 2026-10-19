package agent

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestAccountProfilesKeepSeparateCredentialsAndActiveSelection(t *testing.T) {
	t.Setenv("MITODERM_TEST_CODEX", "1")
	executable, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	binary := filepath.Join(t.TempDir(), "codex")
	if err = os.WriteFile(binary, []byte("#!/bin/sh\nexec '"+strings.ReplaceAll(executable, "'", "'\\''")+"' -test.run=^TestFakeCodexProcess$ \"$@\"\n"), 0700); err != nil {
		t.Fatal(err)
	}
	home := t.TempDir()
	e := &userAgent{}
	if err = e.initializeProfiles(t.TempDir(), binary, home); err != nil {
		t.Fatal(err)
	}
	defer e.closeProfiles()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err = e.service.login(ctx); err != nil {
		t.Fatal(err)
	}
	if err = e.service.readAccount(ctx); err != nil {
		t.Fatal(err)
	}
	if err = e.syncProfiles(ctx); err != nil {
		t.Fatal(err)
	}
	original := e.service
	originalID := e.activeAccountID
	if err = e.addAccount(ctx); err != nil {
		t.Fatal(err)
	}
	if e.service != original || e.activeAccountID != originalID {
		t.Fatal("add changed active account")
	}
	pendingID := e.pendingAccountID
	if pendingID == "" {
		t.Fatal("missing pending profile")
	}
	if err = e.syncProfiles(ctx); err != nil {
		t.Fatal(err)
	}
	if e.pendingAccountID != "" {
		t.Fatal("completed login remained pending")
	}
	if len(e.profileState()) != 2 {
		t.Fatal(e.profileState())
	}
	if err = e.activateAccount(ctx, pendingID); err != nil {
		t.Fatal(err)
	}
	if e.service.home == original.home {
		t.Fatal("shared CODEX_HOME")
	}
	if err = e.activateAccount(ctx, "../foreign"); err == nil {
		t.Fatal("foreign profile accepted")
	}
	e.service.mu.Lock()
	e.service.state.Busy = true
	e.service.mu.Unlock()
	if err = e.activateAccount(ctx, originalID); err == nil {
		t.Fatal("switched during task")
	}
	e.service.mu.Lock()
	e.service.state.Busy = false
	e.service.mu.Unlock()
	next := &userAgent{}
	if err = next.initializeProfiles(e.workspace, e.binary, home); err != nil {
		t.Fatal(err)
	}
	defer next.closeProfiles()
	if next.activeAccountID != pendingID || len(next.profileState()) != 2 {
		t.Fatal("profile selection not restored")
	}
	if err = e.activateAccount(ctx, originalID); err != nil {
		t.Fatal(err)
	}
	if e.service != original {
		t.Fatal("original conversation was replaced")
	}
	if err = e.logoutAccounts(ctx); err != nil {
		t.Fatal(err)
	}
	for _, profile := range e.profiles {
		if _, err = os.Stat(filepath.Join(profileHome(home, profile.ID), "test-account")); !os.IsNotExist(err) {
			t.Fatal("logout-all retained credentials")
		}
	}
}
