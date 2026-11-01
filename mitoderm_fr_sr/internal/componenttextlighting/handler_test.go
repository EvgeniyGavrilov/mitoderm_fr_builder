package componenttextlighting

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func fixture(t *testing.T) (string, Settings) {
	t.Helper()
	root := t.TempDir()
	config, err := os.ReadFile("../../../mitoderm_fr/src/app/config/project.json")
	if err != nil {
		t.Fatal(err)
	}
	files := map[string][]byte{"src/app/config/project.json": config, "src/app/components/Envelope/identity.json": []byte(`{"id":"Envelope"}`)}
	settings := Settings{Intensity: 1, Glow: .45, Diffusion: .038, Color: "#d8bd7e", Distortion: .6, LetterCase: "lower", FontSize: 100, FilamentLighting: true}
	data, _ := json.Marshal(settings)
	files["src/app/components/Envelope/v17/text-light-settings.json"] = data
	for name, value := range files {
		full := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(full), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(full, value, 0644); err != nil {
			t.Fatal(err)
		}
	}
	return root, settings
}
func call(t *testing.T, h *Handler, req request) *httptest.ResponseRecorder {
	t.Helper()
	data, _ := json.Marshal(req)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("PATCH", "/api/components/text-lighting", bytes.NewReader(data)))
	return w
}
func TestPersistAndConflict(t *testing.T) {
	root, initial := fixture(t)
	h := NewHandler(root)
	next := initial
	next.Intensity = 1.5
	req := request{ComponentID: "Envelope", Version: "v17", Expected: &initial, Settings: &next}
	w := call(t, h, req)
	if w.Code != 200 {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	data, err := os.ReadFile(filepath.Join(root, "src/app/components/Envelope/v17/text-light-settings.json"))
	if err != nil {
		t.Fatal(err)
	}
	var stored Settings
	if json.Unmarshal(data, &stored) != nil || stored != next {
		t.Fatal("not persisted")
	}
	next.Intensity = 1.7
	w = call(t, h, req)
	if w.Code != 409 {
		t.Fatalf("expected conflict, got %d", w.Code)
	}
	after, _ := os.ReadFile(filepath.Join(root, "src/app/components/Envelope/v17/text-light-settings.json"))
	if !bytes.Equal(data, after) {
		t.Fatal("conflict overwrote settings")
	}
}
func TestRejectUnsafeOrInvalid(t *testing.T) {
	for _, mode := range []string{"path", "version", "range", "symlink", "missing"} {
		t.Run(mode, func(t *testing.T) {
			root, initial := fixture(t)
			next := initial
			req := request{ComponentID: "Envelope", Version: "v17", Expected: &initial, Settings: &next}
			switch mode {
			case "path":
				req.ComponentID = "../Envelope"
			case "version":
				req.Version = "../../v17"
			case "range":
				next.FontSize = 180
			case "missing":
				req.Version = "v18"
			case "symlink":
				file := filepath.Join(root, "src/app/components/Envelope/v17/text-light-settings.json")
				if err := os.Rename(file, file+".real"); err != nil {
					t.Fatal(err)
				}
				if err := os.Symlink("text-light-settings.json.real", file); err != nil {
					t.Fatal(err)
				}
			}
			w := call(t, NewHandler(root), req)
			if w.Code != 400 {
				t.Fatalf("%d %s", w.Code, w.Body.String())
			}
		})
	}
}

// Копия версии должна сохранять свои параметры, не изменяя освещение исходной версии.
func TestSaveCopiedVersionPreservesSourceAndPersistsColor(t *testing.T) {
	root, initial := fixture(t)
	source := filepath.Join(root, "src/app/components/Envelope/v17/text-light-settings.json")
	target := filepath.Join(root, "src/app/components/Envelope/v21/text-light-settings.json")
	before, err := os.ReadFile(source)
	if err != nil {
		t.Fatal(err)
	}
	if err = os.MkdirAll(filepath.Dir(target), 0755); err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(target, before, 0644); err != nil {
		t.Fatal(err)
	}
	next := initial
	next.Color = "#123456"
	next.Intensity = 1.5
	next.PositionX = 2
	next.ExtraLight = true
	next.FilamentLighting = false
	next.LetterCase = "title"
	next.FontSize = 75
	w := call(t, NewHandler(root), request{ComponentID: "Envelope", Version: "v21", Expected: &initial, Settings: &next})
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	unchanged, err := os.ReadFile(source)
	if err != nil || !bytes.Equal(before, unchanged) {
		t.Fatal("source version changed", err)
	}
	saved, err := os.ReadFile(target)
	if err != nil {
		t.Fatal(err)
	}
	var reloaded Settings
	if err = json.Unmarshal(saved, &reloaded); err != nil || reloaded != next {
		t.Fatal(reloaded, err)
	}
}

func TestInvalidTextFieldsDoNotWrite(t *testing.T) {
	for _, mutate := range []func(*Settings){
		func(s *Settings) { s.LetterCase = "invalid" },
		func(s *Settings) { s.Glow = 3 },
		func(s *Settings) { s.PositionZ = 7 },
		func(s *Settings) { s.Diffusion = 0 },
	} {
		root, initial := fixture(t)
		file := filepath.Join(root, "src/app/components/Envelope/v17/text-light-settings.json")
		before, _ := os.ReadFile(file)
		next := initial
		mutate(&next)
		response := call(t, NewHandler(root), request{ComponentID: "Envelope", Version: "v17", Expected: &initial, Settings: &next})
		if response.Code != 400 {
			t.Fatalf("expected rejection, got %d", response.Code)
		}
		after, _ := os.ReadFile(file)
		if !bytes.Equal(before, after) {
			t.Fatal("invalid text settings changed the file")
		}
	}
}
