package handler

import (
	"mitoderm.local/service/internal/mitocard"
	"net"
	"net/http"
	"os"
	"strings"
)

var application = mitocard.PublicHandler(mitocard.NewHandlerFromEnv())

// Handler is the Vercel entry point. SMTP secrets remain in the function environment.
func Handler(w http.ResponseWriter, r *http.Request) {
	// Vercel supplies this header itself; never trust it in a standalone server.
	if os.Getenv("VERCEL") == "1" {
		if ip := net.ParseIP(strings.TrimSpace(r.Header.Get("X-Vercel-Forwarded-For"))); ip != nil {
			r = r.Clone(r.Context())
			r.RemoteAddr = ip.String()
		}
	}
	application.ServeHTTP(w, r)
}
