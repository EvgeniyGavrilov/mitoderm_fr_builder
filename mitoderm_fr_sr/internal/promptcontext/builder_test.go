package promptcontext

import (
	"context"
	"errors"
	"os"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestBuildUniqueFilesAndText(t *testing.T) {
	var calls atomic.Int32
	doc := Document{Text: "Use [mockup] with [rule]. Again [mockup]. [off] [unknown]", Chips: []Chip{
		{ID: "mockup", Type: Function, Enabled: true, Description: "Desktop layout", Source: Source{Provider: "figma_mcp", URL: "https://www.figma.com/design/abc/Test", ConnectionID: "one"}},
		{ID: "rule", Type: Text, Enabled: true, Text: "Use Tailwind"}, {ID: "off", Type: Function, Enabled: false},
	}}
	b := Builder{Directory: t.TempDir()}
	registry := Registry{"mockup": func(context.Context) (string, error) { calls.Add(1); return "design result", nil }, "off": func(context.Context) (string, error) { t.Error("disabled function ran"); return "", nil }}
	got, err := b.Prepare(context.Background(), doc, registry)
	if err != nil {
		t.Fatal(err)
	}
	if calls.Load() != 1 || len(got.Files) != 1 {
		t.Fatal(calls.Load(), got)
	}
	if !strings.Contains(got.Prompt, "Use Tailwind") || strings.Contains(got.Prompt, "[off]") || !strings.Contains(got.Prompt, "[unknown]") {
		t.Fatal(got.Prompt)
	}
	if strings.Count(got.Prompt, "context:mockup") != 3 {
		t.Fatal(got.Prompt)
	}
	data, err := os.ReadFile(got.Files[0].Path)
	if err != nil {
		t.Fatal(err)
	}
	for _, part := range []string{"Desktop layout", "figma_mcp", "https://www.figma.com", "design result"} {
		if !strings.Contains(string(data), part) {
			t.Fatal(string(data))
		}
	}
	next, err := b.Prepare(context.Background(), doc, registry)
	if err != nil || next.Directory == got.Directory {
		t.Fatal(next, err)
	}
	if _, err = os.Stat(got.Files[0].Path); err != nil {
		t.Fatal("previous snapshot overwritten", err)
	}
}
func TestFunctionsRunInParallelAndFinishBeforeReturn(t *testing.T) {
	started := make(chan struct{}, 2)
	release := make(chan struct{})
	fn := func(ctx context.Context) (string, error) {
		started <- struct{}{}
		select {
		case <-release:
			return "result", nil
		case <-ctx.Done():
			return "", ctx.Err()
		}
	}
	b := Builder{Directory: t.TempDir(), Concurrency: 2}
	done := make(chan error, 1)
	go func() {
		_, err := b.Prepare(context.Background(), Document{Text: "[a][b]", Chips: []Chip{{ID: "a", Type: Function, Enabled: true}, {ID: "b", Type: Function, Enabled: true}}}, Registry{"a": fn, "b": fn})
		done <- err
	}()
	for i := 0; i < 2; i++ {
		select {
		case <-started:
		case <-time.After(time.Second):
			close(release)
			t.Fatal("not parallel")
		}
	}
	select {
	case <-done:
		t.Fatal("returned early")
	default:
	}
	close(release)
	if err := <-done; err != nil {
		t.Fatal(err)
	}
}
func TestFailuresLeaveNoFiles(t *testing.T) {
	for _, tc := range []struct {
		name     string
		doc      Document
		registry Registry
		limit    int
	}{
		{name: "missing function", doc: Document{Text: "[a]", Chips: []Chip{{ID: "a", Type: Function, Enabled: true}}}},
		{name: "unsafe id", doc: Document{Text: "[../a]", Chips: []Chip{{ID: "../a", Type: Function, Enabled: true}}}},
		{name: "duplicate id", doc: Document{Chips: []Chip{{ID: "a", Type: Text}, {ID: "a", Type: Text}}}},
		{name: "invalid type", doc: Document{Chips: []Chip{{ID: "a", Type: "script"}}}},
		{name: "failed resolver", doc: Document{Text: "[a]", Chips: []Chip{{ID: "a", Type: Function, Enabled: true}}}, registry: Registry{"a": func(context.Context) (string, error) { return "", errors.New("failed") }}},
		{name: "too large", limit: 2, doc: Document{Text: "[a]", Chips: []Chip{{ID: "a", Type: Function, Enabled: true}}}, registry: Registry{"a": func(context.Context) (string, error) { return "long result", nil }}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			dir := t.TempDir()
			_, err := (Builder{Directory: dir, MaxResultBytes: tc.limit}).Prepare(context.Background(), tc.doc, tc.registry)
			if err == nil {
				t.Fatal("expected error")
			}
			entries, _ := os.ReadDir(dir)
			if len(entries) != 0 {
				t.Fatal("partial files left")
			}
		})
	}
}
func TestPlainTextAndUnusedSources(t *testing.T) {
	dir := t.TempDir()
	got, err := (Builder{Directory: dir}).Prepare(context.Background(), Document{Text: "plain [unknown]", Chips: []Chip{{ID: "unused", Type: Function, Enabled: true}}}, nil)
	if err != nil || got.Prompt != "plain [unknown]" || got.Directory != "" {
		t.Fatal(got, err)
	}
	entries, _ := os.ReadDir(dir)
	if len(entries) != 0 {
		t.Fatal(entries)
	}
}
func TestCancellation(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	_, err := (Builder{Directory: t.TempDir()}).Prepare(ctx, Document{Text: "[a]", Chips: []Chip{{ID: "a", Type: Function, Enabled: true}}}, Registry{"a": func(ctx context.Context) (string, error) { return "", ctx.Err() }})
	if !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
}

func TestFailureWaitsForOtherSourcesAndKeepsOrder(t *testing.T) {
	started := make(chan struct{}, 1)
	release := make(chan struct{})
	done := make(chan error, 1)
	directory := t.TempDir()
	go func() {
		_, err := (Builder{Directory: directory, Concurrency: 2}).Prepare(context.Background(), Document{Text: "[a][b]", Chips: []Chip{{ID: "a", Type: Function, Enabled: true}, {ID: "b", Type: Function, Enabled: true}}}, Registry{
			"a": func(context.Context) (string, error) { return "", errors.New("failed") },
			"b": func(context.Context) (string, error) { started <- struct{}{}; <-release; return "success", nil },
		})
		done <- err
	}()
	select {
	case <-started:
	case <-time.After(time.Second):
		close(release)
		t.Fatal("second source did not start")
	}
	select {
	case <-done:
		t.Fatal("returned before second source finished")
	default:
	}
	close(release)
	if err := <-done; err == nil {
		t.Fatal("expected source failure")
	}
	entries, _ := os.ReadDir(directory)
	if len(entries) != 0 {
		t.Fatal("failed request left files")
	}
}
func TestConcurrencyBound(t *testing.T) {
	var running, peak atomic.Int32
	fn := func(context.Context) (string, error) {
		n := running.Add(1)
		defer running.Add(-1)
		for {
			old := peak.Load()
			if n <= old || peak.CompareAndSwap(old, n) {
				break
			}
		}
		time.Sleep(5 * time.Millisecond)
		return "result", nil
	}
	doc := Document{Text: "[a][b][c][d]"}
	registry := Registry{}
	for _, id := range []string{"a", "b", "c", "d"} {
		doc.Chips = append(doc.Chips, Chip{ID: id, Type: Function, Enabled: true})
		registry[id] = fn
	}
	prepared, err := (Builder{Directory: t.TempDir(), Concurrency: 2}).Prepare(context.Background(), doc, registry)
	if err != nil {
		t.Fatal(err)
	}
	if peak.Load() > 2 {
		t.Fatal("concurrency exceeded", peak.Load())
	}
	for index, id := range []string{"a", "b", "c", "d"} {
		if prepared.Files[index].ID != id {
			t.Fatal("unstable source order", prepared.Files)
		}
	}
}
