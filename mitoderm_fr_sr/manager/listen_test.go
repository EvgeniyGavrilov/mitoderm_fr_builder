package main

import "testing"

func TestGatewayAddress(t *testing.T) {
	for _, test := range []struct{ port, want string }{
		{"", "127.0.0.1:8080"}, {"18080", "127.0.0.1:18080"},
	} {
		got, err := gatewayAddress(test.port)
		if err != nil || got != test.want {
			t.Fatalf("gatewayAddress(%q) = %q, %v", test.port, got, err)
		}
	}
	for _, port := range []string{"0", "-1", "65536", "0.0.0.0:8080", "http"} {
		if _, err := gatewayAddress(port); err == nil {
			t.Errorf("accepted invalid port %q", port)
		}
	}
}
