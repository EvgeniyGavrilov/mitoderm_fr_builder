package main

import "testing"

func TestValidateListenAddress(t *testing.T) {
	for _, address := range []string{"127.0.0.1:8092", "localhost:8092", "[::1]:8092"} {
		if err := validateListenAddress(address); err != nil {
			t.Errorf("rejected local address %q: %v", address, err)
		}
	}
	for _, address := range []string{"0.0.0.0:8092", ":8092", "192.0.2.1:8092", "example.com:8092", "bad"} {
		if err := validateListenAddress(address); err == nil {
			t.Errorf("accepted public or invalid address %q", address)
		}
	}
}
