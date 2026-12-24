package agent

import (
	"bufio"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// One-time migration of this app's local rollouts. Never import other clients,
// workspaces, reasoning items, credentials or system/developer instructions.
func importLocalChats(root *os.Root, workspace string, catalog *chatCatalog) error {
	err := fs.WalkDir(root.FS(), "sessions", func(path string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.IsDir() || !entry.Type().IsRegular() || !strings.HasSuffix(path, ".jsonl") {
			return nil
		}
		file, err := root.Open(path)
		if err != nil {
			return err
		}
		defer file.Close()
		scanner := bufio.NewScanner(file)
		scanner.Buffer(make([]byte, 64*1024), 32*1024*1024)
		var chat *localChat
		started := false
		for scanner.Scan() {
			var line struct {
				Type      string          `json:"type"`
				Timestamp time.Time       `json:"timestamp"`
				Payload   json.RawMessage `json:"payload"`
			}
			if json.Unmarshal(scanner.Bytes(), &line) != nil {
				continue
			}
			if line.Type == "session_meta" {
				var meta struct{ ID, Originator, Cwd string }
				if json.Unmarshal(line.Payload, &meta) != nil || meta.ID == "" || meta.Originator != "mitoderm_editor" || filepath.Clean(meta.Cwd) != filepath.Clean(workspace) {
					return nil
				}
				if catalog.Chats[meta.ID] != nil || catalog.Deleted[meta.ID] {
					return nil
				}
				chat = &localChat{ID: meta.ID, Title: "Новый чат", UpdatedAt: line.Timestamp, Messages: []Message{}, Activities: []string{}}
			}
			if chat == nil {
				continue
			}
			chat.UpdatedAt = line.Timestamp
			if line.Type == "event_msg" {
				var event struct {
					Type string
					Info *struct {
						Total  logTokenBreakdown `json:"total_token_usage"`
						Last   logTokenBreakdown `json:"last_token_usage"`
						Window *int64            `json:"model_context_window"`
					}
				}
				if json.Unmarshal(line.Payload, &event) != nil {
					continue
				}
				if event.Type == "task_started" {
					started = true
				}
				if event.Type == "token_count" && event.Info != nil {
					chat.Usage = &tokenUsage{Total: event.Info.Total.tokens(), Last: event.Info.Last.tokens(), ModelContextWindow: event.Info.Window}
				}
			}
			if line.Type == "response_item" && started {
				var item struct {
					Type, Role, Channel string
					Content             []struct{ Type, Text string }
				}
				if json.Unmarshal(line.Payload, &item) != nil || item.Type != "message" {
					continue
				}
				if item.Role != "user" && !(item.Role == "assistant" && (item.Channel == "final" || item.Channel == "commentary" || item.Channel == "")) {
					continue
				}
				var text strings.Builder
				for _, content := range item.Content {
					if content.Type == "input_text" || content.Type == "output_text" {
						text.WriteString(content.Text)
					}
				}
				if text.Len() > 0 {
					chat.Messages = append(chat.Messages, Message{fmt.Sprintf("import-%d", len(chat.Messages)), item.Role, text.String()})
				}
			}
		}
		if err := scanner.Err(); err != nil {
			return fmt.Errorf("read local chat: %w", err)
		}
		if chat != nil {
			for _, m := range chat.Messages {
				if m.Role == "user" {
					chat.Title = chatTitle(m.Text)
					break
				}
			}
			catalog.Chats[chat.ID] = chat
		}
		return nil
	})
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	return err
}

type logTokenBreakdown struct {
	Input      int64 `json:"input_tokens"`
	Cached     int64 `json:"cached_input_tokens"`
	CacheWrite int64 `json:"cache_write_input_tokens"`
	Output     int64 `json:"output_tokens"`
	Reasoning  int64 `json:"reasoning_output_tokens"`
	Total      int64 `json:"total_tokens"`
}

func (v logTokenBreakdown) tokens() tokenBreakdown {
	return tokenBreakdown{v.Input, v.Cached, v.CacheWrite, v.Output, v.Reasoning, v.Total}
}
