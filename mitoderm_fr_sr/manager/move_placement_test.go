package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"mitoderm.local/service/internal/auth"
	"mitoderm.local/service/internal/componentbuilder"
)

func TestMovePlacementRouteAuthorization(t *testing.T) {
	root := t.TempDir()
	mux, users := navTestRoutes(t, root)
	authorization, err := auth.New(users)
	if err != nil {
		t.Fatal(err)
	}
	registerMovePlacement(mux, componentbuilder.NewHandler(root), authorization)
	// Use the same auth service for issuing the token and checking this route.
	login := httptest.NewRecorder()
	loginMux := http.NewServeMux()
	authorization.Register(loginMux)
	loginMux.ServeHTTP(login, httptest.NewRequest("POST", "http://localhost/api/auth/login", strings.NewReader(`{"login":"test-editor","password":"test-password-123"}`)))
	var session struct{ Token string }
	if json.Unmarshal(login.Body.Bytes(), &session) != nil || session.Token == "" {
		t.Fatal(login.Body.String())
	}
	for _, tc := range []struct {
		name, token, origin string
		denied              bool
		status              int
	}{
		{"anonymous", "", "", false, 401},
		{"invalid token", "invalid", "", false, 401},
		{"not an editor", session.Token, "", true, 403},
		{"external origin", session.Token, "https://external.example", false, 403},
		{"authorized reaches validation", session.Token, "", false, 400},
	} {
		t.Run(tc.name, func(t *testing.T) {
			users.denied = tc.denied
			r := httptest.NewRequest("PATCH", "http://localhost/api/components/placements/move", strings.NewReader(`{}`))
			r.Header.Set("Authorization", "Bearer "+tc.token)
			r.Header.Set("Origin", tc.origin)
			w := httptest.NewRecorder()
			mux.ServeHTTP(w, r)
			if w.Code != tc.status {
				t.Fatal(w.Code, w.Body.String())
			}
		})
	}
}
