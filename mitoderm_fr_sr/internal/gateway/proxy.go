// Package gateway contains the public-to-internal HTTP routing boundary.
package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"path"
	"strings"
	"time"
)

// ErrorResponse is returned for gateway failures before a domain service response exists.
type ErrorResponse struct {
	Error struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	} `json:"error"`
}

// NewServiceProxy creates a fixed loopback route which replaces browser credentials with a service token.
func NewServiceProxy(prefix, rawTarget, token string) (http.Handler, error) {
	if !strings.HasPrefix(prefix, "/api/") || strings.HasSuffix(prefix, "/") || path.Clean(prefix) != prefix || len(token) < 24 {
		return nil, fmt.Errorf("invalid gateway prefix or service token")
	}
	target, err := url.Parse(rawTarget)
	if err != nil || target.Scheme != "http" || target.User != nil || target.RawQuery != "" || target.Fragment != "" || (target.Path != "" && target.Path != "/") {
		return nil, fmt.Errorf("invalid internal service target")
	}
	host := target.Hostname()
	if host != "localhost" && !isLoopback(host) {
		return nil, fmt.Errorf("internal service target must be loopback")
	}
	target.Path = ""
	transport := http.DefaultTransport.(*http.Transport).Clone()
	transport.DialContext = (&net.Dialer{Timeout: 3 * time.Second, KeepAlive: 30 * time.Second}).DialContext
	transport.ResponseHeaderTimeout = 10 * time.Second
	proxy := &httputil.ReverseProxy{
		Rewrite: func(request *httputil.ProxyRequest) {
			request.SetURL(target)
			request.Out.Host = target.Host
			request.Out.Header.Del("Authorization")
			request.Out.Header.Set("Authorization", "Bearer "+token)
			for _, header := range []string{"Forwarded", "X-Forwarded", "X-Forwarded-Host", "X-Forwarded-Proto", "X-Forwarded-For"} {
				request.Out.Header.Del(header)
			}
		},
		Transport: transport,
		ErrorHandler: func(w http.ResponseWriter, r *http.Request, cause error) {
			status, code, message := http.StatusBadGateway, "bad_gateway", "Внутренний сервис недоступен"
			if errors.Is(cause, context.DeadlineExceeded) {
				status, code = http.StatusGatewayTimeout, "gateway_timeout"
			}
			if r.Context().Err() == nil {
				writeGatewayJSON(w, status, code, message)
			}
		},
	}
	return http.StripPrefix(prefix, proxy), nil
}

func isLoopback(host string) bool {
	address := net.ParseIP(host)
	return address != nil && address.IsLoopback()
}

// ServiceUnavailable keeps an unconfigured optional service behind the same authenticated boundary.
func ServiceUnavailable(w http.ResponseWriter, _ *http.Request) {
	writeGatewayJSON(w, http.StatusServiceUnavailable, "service_unavailable", "Сервис не настроен в этом запуске")
}

func writeGatewayJSON(w http.ResponseWriter, status int, code, message string) {
	var response ErrorResponse
	response.Error.Code = code
	response.Error.Message = message
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(response)
}
