package gateway

import (
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"
)

const gatewayTestToken = "gateway-internal-token-1234"

func TestServiceProxyRewritesRouteAndReplacesCredentials(t *testing.T) {
	type receivedRequest struct {
		authorization string
		forwarded     string
		xForwarded    string
		path          string
		query         url.Values
	}
	received := make(chan receivedRequest, 1)
	backend := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		received <- receivedRequest{r.Header.Get("Authorization"), r.Header.Get("Forwarded"), r.Header.Get("X-Forwarded-Host"), r.URL.Path, r.URL.Query()}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"status":"ok"}`))
	}))
	defer backend.Close()
	proxy, err := NewServiceProxy("/api/context-workspace", backend.URL, gatewayTestToken)
	if err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest("GET", "http://localhost/api/context-workspace/v1/tree?kind=component&id=SceneNavMenu", nil)
	request.Header.Set("Authorization", "Bearer browser-jwt")
	request.Header.Set("Forwarded", `for="192.0.2.1";host=evil.example`)
	request.Header.Set("X-Forwarded-Host", "evil.example")
	response := httptest.NewRecorder()
	proxy.ServeHTTP(response, request)
	if response.Code != 200 {
		t.Fatalf("proxy: %d %s", response.Code, response.Body.String())
	}
	got := <-received
	if got.authorization != "Bearer "+gatewayTestToken || got.forwarded != "" || got.xForwarded != "" {
		t.Fatalf("credential or forwarding headers leaked: %+v", got)
	}
	if got.path != "/v1/tree" || got.query.Get("kind") != "component" || got.query.Get("id") != "SceneNavMenu" {
		t.Fatalf("rewritten request: %+v", got)
	}
}

func TestServiceProxyValidatesFixedInternalTarget(t *testing.T) {
	for _, test := range []struct{ prefix, target, token string }{
		{"/api/context-workspace", "http://example.com", gatewayTestToken},
		{"/api/context-workspace", "https://127.0.0.1:8092", gatewayTestToken},
		{"/api/context-workspace", "http://127.0.0.1:8092/base", gatewayTestToken},
		{"api/context-workspace", "http://127.0.0.1:8092", gatewayTestToken},
		{"/api/context-workspace", "http://127.0.0.1:8092", "short"},
	} {
		if _, err := NewServiceProxy(test.prefix, test.target, test.token); err == nil {
			t.Fatalf("accepted invalid route: %+v", test)
		}
	}
}

func TestServiceProxyFailureAndUnavailableResponse(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	address := listener.Addr().String()
	if err = listener.Close(); err != nil {
		t.Fatal(err)
	}
	proxy, err := NewServiceProxy("/api/context-workspace", "http://"+address, gatewayTestToken)
	if err != nil {
		t.Fatal(err)
	}
	response := httptest.NewRecorder()
	proxy.ServeHTTP(response, httptest.NewRequest("GET", "http://localhost/api/context-workspace/v1/tree", nil))
	if response.Code != http.StatusBadGateway {
		t.Fatalf("backend failure: %d %s", response.Code, response.Body.String())
	}
	var problem ErrorResponse
	if err = json.Unmarshal(response.Body.Bytes(), &problem); err != nil || problem.Error.Code != "bad_gateway" {
		t.Fatalf("backend error: %+v %v", problem, err)
	}
	response = httptest.NewRecorder()
	ServiceUnavailable(response, httptest.NewRequest("GET", "/api/context-workspace/v1/tree", nil))
	if response.Code != http.StatusServiceUnavailable {
		t.Fatalf("unavailable: %d", response.Code)
	}
}
