package agent

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"sort"
	"strings"
	"time"

	"mitoderm.local/service/internal/promptcontext"
)

// The catalog belongs to this local editor/OpenAI profile. It contains no credentials.
// Codex owns model history; this file owns UI history, drafts and usage snapshots.
type localChat struct {
	ID            string               `json:"id"`
	Title         string               `json:"title"`
	UpdatedAt     time.Time            `json:"updatedAt"`
	Messages      []Message            `json:"messages"`
	Activities    []string             `json:"activities"`
	Context       json.RawMessage      `json:"context,omitempty"`
	Usage         *tokenUsage          `json:"usage,omitempty"`
	UsageHistory  []usageStep          `json:"usageHistory,omitempty"`
	TraceActions  []traceAction        `json:"traceActions,omitempty"`
	Draft         *versionPublication  `json:"draft,omitempty"`
	DraftPrompt   string               `json:"draftPrompt,omitempty"`
	DraftFiles    []promptcontext.File `json:"draftFiles,omitempty"`
	DraftSource   string               `json:"draftSource,omitempty"`
	RemoteMissing bool                 `json:"remoteMissing,omitempty"`
}
type chatView struct {
	ID            string      `json:"id"`
	Title         string      `json:"title"`
	UpdatedAt     time.Time   `json:"updatedAt"`
	Usage         *tokenUsage `json:"usage,omitempty"`
	ContextTokens *int64      `json:"contextTokens"`
	RemoteMissing bool        `json:"remoteMissing,omitempty"`
}
type chatCatalog struct {
	Active  string                `json:"active"`
	Chats   map[string]*localChat `json:"chats"`
	Deleted map[string]bool       `json:"deleted"`
}

const chatCatalogFile = "mitoderm-chats.json"

func (s *Service) loadChatsLocked() error {
	if s.chatsLoaded {
		return nil
	}
	catalog := chatCatalog{Chats: map[string]*localChat{}, Deleted: map[string]bool{}}
	if s.home != "" {
		root, err := os.OpenRoot(s.home)
		if err != nil {
			return err
		}
		defer root.Close()
		data, err := root.ReadFile(chatCatalogFile)
		if err == nil {
			if err = json.Unmarshal(data, &catalog); err != nil {
				return fmt.Errorf("read chat catalog: %w", err)
			}
		} else if !errors.Is(err, os.ErrNotExist) {
			return err
		}
		if catalog.Chats == nil {
			catalog.Chats = map[string]*localChat{}
		}
		if catalog.Deleted == nil {
			catalog.Deleted = map[string]bool{}
		}
		if err := importLocalChats(root, s.workspace, &catalog); err != nil {
			return err
		}
	}
	s.chats, s.deletedChats, s.chatsLoaded = catalog.Chats, catalog.Deleted, true
	if s.state.ThreadID == "" && catalog.Active != "" {
		if chat := s.chats[catalog.Active]; chat != nil && !chat.RemoteMissing {
			s.restoreChatLocked(chat)
		}
	}
	s.updateChatViewsLocked()
	return nil
}

func (s *Service) updateChatViewsLocked() {
	s.state.Chats = []chatView{}
	for _, chat := range s.chats {
		if chat == nil {
			continue
		}
		s.state.Chats = append(s.state.Chats, chatView{ID: chat.ID, Title: chat.Title, UpdatedAt: chat.UpdatedAt, Usage: chat.Usage, ContextTokens: contextTokens(chat.Usage), RemoteMissing: chat.RemoteMissing})
	}
	sort.Slice(s.state.Chats, func(i, j int) bool { return s.state.Chats[i].UpdatedAt.After(s.state.Chats[j].UpdatedAt) })
}

func (s *Service) saveChatsLocked() error {
	s.updateChatViewsLocked()
	if s.home == "" {
		return nil
	}
	data, err := json.Marshal(chatCatalog{s.state.ThreadID, s.chats, s.deletedChats})
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(s.home)
	if err != nil {
		return err
	}
	defer root.Close()
	id, err := newAccountID()
	if err != nil {
		return err
	}
	tmp := ".chats-" + id + ".tmp"
	f, err := root.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(tmp)
	_, writeErr := f.Write(data)
	err = errors.Join(writeErr, f.Sync(), f.Close())
	if err != nil {
		return err
	}
	return root.Rename(tmp, chatCatalogFile)
}

func (s *Service) checkpointChatLocked() {
	if s.state.ThreadID == "" {
		return
	}
	if err := s.loadChatsLocked(); err != nil {
		s.state.Error = err.Error()
		return
	}
	id := s.state.ThreadID
	chat := s.chats[id]
	if chat == nil {
		chat = &localChat{ID: id, Title: "Новый чат"}
		s.chats[id] = chat
	}
	chat.Messages = append([]Message{}, s.state.Messages...)
	chat.Activities = append([]string{}, s.state.Activities...)
	chat.Context, chat.Usage = s.state.Context, s.state.Usage
	chat.UsageHistory = append([]usageStep{}, s.state.UsageHistory...)
	chat.TraceActions = append([]traceAction{}, s.state.TraceActions...)
	chat.Draft = s.draftVersion
	chat.DraftPrompt, chat.DraftSource, chat.DraftFiles = "", "", nil
	if chat.Draft != nil {
		chat.DraftPrompt, chat.DraftSource, chat.DraftFiles = chat.Draft.Prompt, chat.Draft.SourceVersion, chat.Draft.Files
	}
	for _, message := range chat.Messages {
		if message.Role == "user" {
			chat.Title = chatTitle(message.Text)
			break
		}
	}
	chat.UpdatedAt = time.Now().UTC()
	if err := s.saveChatsLocked(); err != nil {
		s.state.Error = "Не удалось сохранить чаты: " + err.Error()
	}
}

func chatTitle(text string) string {
	if _, tail, ok := strings.Cut(text, "Запрос пользователя:\n"); ok {
		text = tail
	}
	text = strings.Join(strings.Fields(text), " ")
	r := []rune(text)
	if len(r) > 72 {
		text = string(r[:72]) + "…"
	}
	if text == "" {
		return "Новый чат"
	}
	return text
}

func (s *Service) restoreChatLocked(chat *localChat) {
	s.state.ThreadID, s.state.Connected = chat.ID, false
	s.state.Messages, s.state.Activities = append([]Message{}, chat.Messages...), append([]string{}, chat.Activities...)
	s.state.Context, s.state.Usage = chat.Context, chat.Usage
	s.state.UsageHistory = append([]usageStep{}, chat.UsageHistory...)
	s.state.TraceActions = append([]traceAction{}, chat.TraceActions...)
	s.outputSizes = map[string]int64{}
	s.state.Error, s.turnID = "", ""
	s.state.Approvals = []Approval{}
	s.state.PublishedVersion = nil
	s.pendingVersion, s.draftVersion = nil, chat.Draft
	if s.draftVersion != nil {
		s.draftVersion.Prompt, s.draftVersion.SourceVersion, s.draftVersion.Files = chat.DraftPrompt, chat.DraftSource, chat.DraftFiles
	}
	s.state.PreparedVersion = s.draftVersion
	s.sequence = len(chat.Messages)
}

func (s *Service) chatRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/agent/chats", func(w http.ResponseWriter, r *http.Request) {
		s.mu.Lock()
		defer s.mu.Unlock()
		if err := s.loadChatsLocked(); err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		s.updateChatViewsLocked()
		respond(w, map[string]any{"chats": s.state.Chats, "threadId": s.state.ThreadID})
	})
	mux.HandleFunc("POST /api/agent/chats/create", func(w http.ResponseWriter, r *http.Request) { s.changeChat(w, r, "create") })
	mux.HandleFunc("POST /api/agent/chats/select", func(w http.ResponseWriter, r *http.Request) { s.changeChat(w, r, "select") })
	mux.HandleFunc("POST /api/agent/chats/delete", func(w http.ResponseWriter, r *http.Request) { s.changeChat(w, r, "delete") })
	mux.HandleFunc("POST /api/agent/chats/compact", s.compactChat)
}

func (s *Service) changeChat(w http.ResponseWriter, r *http.Request, action string) {
	var req struct {
		ID string `json:"id"`
	}
	if err := decode(w, r, &req); err != nil {
		http.Error(w, err.Error(), 400)
		return
	}
	s.mu.Lock()
	if err := s.loadChatsLocked(); err != nil {
		s.mu.Unlock()
		http.Error(w, err.Error(), 500)
		return
	}
	if s.state.Busy || s.preparing || !s.state.Connected {
		s.mu.Unlock()
		http.Error(w, "Подключитесь и дождитесь завершения задачи", 409)
		return
	}
	if action != "create" && s.chats[req.ID] == nil {
		s.mu.Unlock()
		http.Error(w, "Чат не найден", 404)
		return
	}
	if action == "select" && s.chats[req.ID].RemoteMissing {
		s.mu.Unlock()
		http.Error(w, "История Codex удалена. Локальная копия сохранена; используйте новый чат.", 409)
		return
	}
	s.checkpointChatLocked()
	previous := s.chats[s.state.ThreadID]
	c := s.client
	s.preparing = true
	s.mu.Unlock()
	defer func() { s.mu.Lock(); s.preparing = false; s.mu.Unlock() }()
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	if action == "delete" {
		remoteMissing := s.chats[req.ID].RemoteMissing
		if c == nil && !remoteMissing {
			http.Error(w, "Codex не подключён", 409)
			return
		}
		// Protocol deletion removes Codex history as well as the UI catalog.
		if !remoteMissing {
			if err := c.call(ctx, "thread/delete", map[string]string{"threadId": req.ID}, nil); err != nil {
				http.Error(w, err.Error(), 502)
				return
			}
		}
		s.mu.Lock()
		delete(s.chats, req.ID)
		s.deletedChats[req.ID] = true
		if s.state.ThreadID == req.ID {
			s.restoreChatLocked(&localChat{})
		}
		err := s.saveChatsLocked()
		s.mu.Unlock()
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		respond(w, map[string]bool{"ok": true})
		return
	}
	s.mu.Lock()
	if action == "select" {
		s.restoreChatLocked(s.chats[req.ID])
	} else {
		s.restoreChatLocked(&localChat{})
	}
	s.mu.Unlock()
	if err := s.connect(ctx); err != nil {
		s.mu.Lock()
		if previous != nil {
			s.restoreChatLocked(previous)
			s.state.Connected = true
		}
		s.mu.Unlock()
		http.Error(w, err.Error(), 502)
		return
	}
	respond(w, map[string]bool{"ok": true})
}

func (s *Service) compactChat(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ThreadID string `json:"threadId"`
	}
	if err := decode(w, r, &req); err != nil {
		http.Error(w, err.Error(), 400)
		return
	}
	s.mu.Lock()
	if !s.state.Connected || s.state.Busy || s.preparing || s.state.ThreadID == "" {
		s.mu.Unlock()
		http.Error(w, "Дождитесь завершения текущей задачи", 409)
		return
	}
	if req.ThreadID != s.state.ThreadID {
		s.mu.Unlock()
		http.Error(w, "Выбранный чат изменился. Повторите запрос.", 409)
		return
	}
	c, thread := s.client, s.state.ThreadID
	s.state.Busy = true
	s.state.Error = ""
	s.activity("Запрошено сжатие контекста")
	s.checkpointChatLocked()
	s.mu.Unlock()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if err := c.call(ctx, "thread/compact/start", map[string]string{"threadId": thread}, nil); err != nil {
		if errors.Is(err, context.DeadlineExceeded) {
			c.close()
		}
		s.mu.Lock()
		s.state.Busy = false
		s.state.Error = err.Error()
		s.checkpointChatLocked()
		s.mu.Unlock()
		http.Error(w, err.Error(), 502)
		return
	}
	respond(w, map[string]bool{"ok": true})
}
