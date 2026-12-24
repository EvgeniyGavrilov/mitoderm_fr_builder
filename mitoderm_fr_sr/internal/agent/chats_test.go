package agent

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func chatTestService(t *testing.T) *Service {
	t.Helper()
	t.Setenv("MITODERM_TEST_CODEX", "1")
	executable, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	binary := filepath.Join(t.TempDir(), "codex")
	if err = os.WriteFile(binary, []byte("#!/bin/sh\nexec '"+strings.ReplaceAll(executable, "'", "'\\''")+"' -test.run=^TestFakeCodexProcess$ \"$@\"\n"), 0700); err != nil {
		t.Fatal(err)
	}
	s := New(t.TempDir(), binary)
	s.home = t.TempDir()
	t.Cleanup(s.Close)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err = s.connect(ctx); err != nil {
		t.Fatal(err)
	}
	return s
}
func chatHTTP(s *Service, method, path, body string) *httptest.ResponseRecorder {
	mux := http.NewServeMux()
	s.chatRoutes(mux)
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest(method, "/api/agent/"+path, strings.NewReader(body)))
	return w
}

func TestChatsCreateSelectDeletePersistAndIsolateUsage(t *testing.T) {
	s := chatTestService(t)
	first := s.state.ThreadID
	s.mu.Lock()
	s.state.Messages = []Message{{"u", "user", "First request"}}
	s.state.Context = json.RawMessage(`{"componentId":"First"}`)
	s.state.UsageHistory = []usageStep{{ResponseID: "response", TurnID: "turn"}}
	s.state.TraceActions = []traceAction{{ItemID: "item", TurnID: "turn"}}
	s.checkpointChatLocked()
	s.mu.Unlock()
	usage := `{"threadId":"` + first + `","tokenUsage":{"total":{"inputTokens":1000,"cachedInputTokens":800,"outputTokens":50,"reasoningOutputTokens":10,"totalTokens":1050},"last":{"inputTokens":400,"outputTokens":25,"totalTokens":425},"modelContextWindow":10000}}`
	for i := 0; i < 2; i++ {
		s.event(packet{Method: "thread/tokenUsage/updated", Params: json.RawMessage(usage)})
	}
	if s.state.Usage.Total.TotalTokens != 1050 {
		t.Fatal("cumulative event was double counted")
	}
	if w := chatHTTP(s, "POST", "chats/create", `{}`); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	second := s.state.ThreadID
	if second == first || len(s.state.Messages) != 0 || s.state.Usage != nil || len(s.state.Context) != 0 || len(s.state.UsageHistory) != 0 || len(s.state.TraceActions) != 0 {
		t.Fatal("new chat inherited context")
	}
	s.event(packet{Method: "thread/tokenUsage/updated", Params: json.RawMessage(usage)})
	if s.state.Usage != nil {
		t.Fatal("late event polluted new chat")
	}
	if w := chatHTTP(s, "POST", "chats/select", `{"id":"`+first+`"}`); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	if s.state.Usage.Total.TotalTokens != 1050 || s.state.Messages[0].Text != "First request" || len(s.state.UsageHistory) != 1 || len(s.state.TraceActions) != 1 {
		t.Fatal("selection lost history")
	}
	data, err := os.ReadFile(filepath.Join(s.home, "test-last-resume.json"))
	if err != nil || !strings.Contains(string(data), first) {
		t.Fatal("did not resume selected Codex thread", err)
	}
	restored := New(s.workspace, "")
	restored.home = s.home
	if err = restored.loadChatsLocked(); err != nil {
		t.Fatal(err)
	}
	if len(restored.chats) != 2 || restored.state.ThreadID != first || restored.state.Usage.Total.TotalTokens != 1050 || len(restored.state.UsageHistory) != 1 || len(restored.state.TraceActions) != 1 {
		t.Fatal("restart lost catalog")
	}
	if w := chatHTTP(s, "POST", "chats/delete", `{"id":"`+second+`"}`); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	if s.chats[second] != nil || !s.deletedChats[second] {
		t.Fatal("chat not deleted")
	}
	if w := chatHTTP(s, "POST", "chats/select", `{"id":"`+second+`"}`); w.Code != 404 {
		t.Fatal(w.Code, w.Body)
	}
	if w := chatHTTP(s, "POST", "chats/delete", `{"id":"../foreign"}`); w.Code != 404 {
		t.Fatal("foreign chat accepted")
	}
	if w := chatHTTP(s, "POST", "chats/delete", `{"id":"`+first+`"}`); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	if s.state.ThreadID != "" || s.state.Usage != nil || len(s.state.Messages) != 0 || len(s.state.UsageHistory) != 0 || len(s.state.TraceActions) != 0 {
		t.Fatal("deleted active chat still visible")
	}
}

func TestChatMutationsBlockedWhileWorkingOrPreparing(t *testing.T) {
	s := chatTestService(t)
	for _, preparing := range []bool{false, true} {
		s.mu.Lock()
		s.state.Busy = !preparing
		s.preparing = preparing
		s.mu.Unlock()
		for _, action := range []string{"create", "select", "delete"} {
			w := chatHTTP(s, "POST", "chats/"+action, `{"id":"`+s.state.ThreadID+`"}`)
			if w.Code != 409 {
				t.Fatal(action, w.Code, w.Body)
			}
		}
	}
}

func TestUsageTraceRecordsExactStepsAndToolOutput(t *testing.T) {
	s := chatTestService(t)
	thread := s.state.ThreadID
	s.event(packet{Method: "thread/tokenUsage/updated", Params: json.RawMessage(`{"threadId":"` + thread + `","tokenUsage":{"modelContextWindow":10000}}`)})
	s.event(packet{Method: "turn/started", Params: json.RawMessage(`{"threadId":"` + thread + `","turn":{"id":"turn-1"}}`)})
	first := `{"threadId":"` + thread + `","turnId":"turn-1","responseId":"response-1","usage":{"inputTokens":100,"cachedInputTokens":60,"outputTokens":20,"reasoningOutputTokens":10,"totalTokens":120}}`
	s.event(packet{Method: "rawResponse/completed", Params: json.RawMessage(first)})
	s.event(packet{Method: "item/commandExecution/outputDelta", Params: json.RawMessage(`{"threadId":"` + thread + `","turnId":"turn-1","itemId":"command-1","delta":"abc"}`)})
	s.event(packet{Method: "item/completed", Params: json.RawMessage(`{"threadId":"` + thread + `","turnId":"turn-1","item":{"id":"command-1","type":"commandExecution","command":"cat large.json","status":"completed","aggregatedOutput":"abcdef","durationMs":12}}`)})
	second := `{"threadId":"` + thread + `","turnId":"turn-1","responseId":"response-2","usage":{"inputTokens":300,"cachedInputTokens":100,"outputTokens":40,"reasoningOutputTokens":20,"totalTokens":340}}`
	s.event(packet{Method: "rawResponse/completed", Params: json.RawMessage(second)})
	s.event(packet{Method: "rawResponse/completed", Params: json.RawMessage(second)})
	s.event(packet{Method: "turn/completed", Params: json.RawMessage(`{"threadId":"` + thread + `","turn":{"id":"turn-1","status":"completed"}}`)})
	if len(s.state.UsageHistory) != 2 || s.state.UsageHistory[1].Usage.TotalTokens != 340 {
		t.Fatal("unexpected model history", s.state.UsageHistory)
	}
	if s.state.UsageHistory[0].ModelContextWindow == nil || *s.state.UsageHistory[0].ModelContextWindow != 10000 {
		t.Fatal("context window was not captured")
	}
	if len(s.state.TraceActions) != 1 || s.state.TraceActions[0].Title != "cat large.json" || s.state.TraceActions[0].OutputBytes == nil || *s.state.TraceActions[0].OutputBytes != 6 {
		t.Fatal("unexpected tool trace", s.state.TraceActions)
	}
	restored := New(s.workspace, "")
	restored.home = s.home
	if err := restored.loadChatsLocked(); err != nil {
		t.Fatal(err)
	}
	if len(restored.state.UsageHistory) != 2 || len(restored.state.TraceActions) != 1 {
		t.Fatal("usage trace was not restored")
	}
	s.event(packet{Method: "rawResponse/completed", Params: json.RawMessage(`{"threadId":"other","turnId":"turn-other","responseId":"foreign","usage":{"totalTokens":1}}`)})
	if len(s.state.UsageHistory) != 2 {
		t.Fatal("foreign response changed active history")
	}
}

func TestCompactChatUsesSelectedCodexThread(t *testing.T) {
	s := chatTestService(t)
	thread := s.state.ThreadID
	if w := chatHTTP(s, "POST", "chats/compact", `{"threadId":"foreign"}`); w.Code != 409 {
		t.Fatal(w.Code, w.Body)
	}
	if w := chatHTTP(s, "POST", "chats/compact", `{"threadId":"`+thread+`"}`); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	data, err := os.ReadFile(filepath.Join(s.home, "test-last-compact.json"))
	if err != nil || !strings.Contains(string(data), thread) {
		t.Fatal("compaction did not reach Codex", err)
	}
	if s.state.Busy {
		t.Fatal("completed compaction left service busy")
	}
}

func TestImportOnlyEditorWorkspaceAndPublicMessages(t *testing.T) {
	home, workspace := t.TempDir(), t.TempDir()
	if err := os.Mkdir(filepath.Join(home, "sessions"), 0700); err != nil {
		t.Fatal(err)
	}
	write := func(name, id, origin, cwd string) {
		f, err := os.Create(filepath.Join(home, "sessions", name+".jsonl"))
		if err != nil {
			t.Fatal(err)
		}
		defer f.Close()
		e := json.NewEncoder(f)
		for _, row := range []map[string]any{
			{"type": "session_meta", "payload": map[string]string{"id": id, "originator": origin, "cwd": cwd}},
			{"type": "response_item", "payload": map[string]any{"type": "message", "role": "developer", "content": []map[string]string{{"type": "input_text", "text": "instructions"}}}},
			{"type": "event_msg", "payload": map[string]string{"type": "task_started"}},
			{"type": "response_item", "payload": map[string]any{"type": "message", "role": "assistant", "channel": "analysis", "content": []map[string]string{{"type": "output_text", "text": "not public"}}}},
			{"type": "response_item", "payload": map[string]any{"type": "message", "role": "user", "content": []map[string]string{{"type": "input_text", "text": "Visible request"}}}},
			{"type": "event_msg", "payload": map[string]any{"type": "token_count", "info": map[string]any{"total_token_usage": map[string]int{"input_tokens": 80, "output_tokens": 20, "total_tokens": 100}, "last_token_usage": map[string]int{"input_tokens": 40, "output_tokens": 10}}}},
		} {
			if err = e.Encode(row); err != nil {
				t.Fatal(err)
			}
		}
	}
	write("own", "own", "mitoderm_editor", workspace)
	write("foreign", "foreign", "other_client", workspace)
	write("workspace", "workspace", "mitoderm_editor", "/other")
	s := New(workspace, "")
	s.home = home
	if err := s.loadChatsLocked(); err != nil {
		t.Fatal(err)
	}
	if len(s.chats) != 1 || len(s.chats["own"].Messages) != 1 || s.chats["own"].Usage.Total.TotalTokens != 100 {
		t.Fatal("incorrect import")
	}
	s.deletedChats["own"] = true
	delete(s.chats, "own")
	if err := s.saveChatsLocked(); err != nil {
		t.Fatal(err)
	}
	next := New(workspace, "")
	next.home = home
	if err := next.loadChatsLocked(); err != nil {
		t.Fatal(err)
	}
	if len(next.chats) != 0 {
		t.Fatal("deleted chat re-imported")
	}
}

func TestMissingRolloutRecoversWithFreshChatAndKeepsLocalCopy(t *testing.T) {
	s := chatTestService(t)
	s.mu.Lock()
	s.state.ThreadID = "missing-rollout"
	s.state.Messages = []Message{{"local", "user", "Сохранённый локальный запрос"}}
	s.state.Usage = &tokenUsage{Total: tokenBreakdown{TotalTokens: 100}}
	s.checkpointChatLocked()
	s.state.Connected = false
	s.mu.Unlock()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := s.connect(ctx); err != nil {
		t.Fatal("missing rollout prevented recovery", err)
	}
	if !s.state.Connected || s.state.ThreadID == "" || s.state.ThreadID == "missing-rollout" || len(s.state.Messages) != 0 || s.state.Usage != nil {
		t.Fatal("fresh chat did not replace missing remote thread", s.state)
	}
	if chat := s.chats["missing-rollout"]; chat == nil || !chat.RemoteMissing || len(chat.Messages) != 1 || chat.Usage.Total.TotalTokens != 100 {
		t.Fatal("local copy was not preserved", chat)
	}
	if !strings.Contains(s.state.Error, "новый чат") {
		t.Fatal("recovery warning is not visible", s.state.Error)
	}
	if w := chatHTTP(s, "POST", "chats/create", `{}`); w.Code != 200 {
		t.Fatal("cannot create chat after recovery", w.Code, w.Body)
	}
	if w := chatHTTP(s, "POST", "chats/select", `{"id":"missing-rollout"}`); w.Code != 409 {
		t.Fatal("missing remote thread was resumed again", w.Code, w.Body)
	}
	if w := chatHTTP(s, "POST", "chats/delete", `{"id":"missing-rollout"}`); w.Code != 200 || s.chats["missing-rollout"] != nil {
		t.Fatal("cannot delete local copy", w.Code, w.Body)
	}
}
