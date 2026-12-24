package agent

import (
	"encoding/json"
	"strings"
	"time"
)

type usageStep struct {
	ResponseID         string         `json:"responseId"`
	TurnID             string         `json:"turnId"`
	Timestamp          time.Time      `json:"timestamp"`
	Usage              tokenBreakdown `json:"usage"`
	ModelContextWindow *int64         `json:"modelContextWindow,omitempty"`
}

type traceAction struct {
	ItemID      string    `json:"itemId"`
	TurnID      string    `json:"turnId"`
	Timestamp   time.Time `json:"timestamp"`
	Type        string    `json:"type"`
	Title       string    `json:"title"`
	Status      string    `json:"status"`
	OutputBytes *int64    `json:"outputBytes,omitempty"`
	DurationMS  *int64    `json:"durationMs,omitempty"`
}

type eventItem struct {
	ID               string          `json:"id"`
	Type             string          `json:"type"`
	Text             string          `json:"text"`
	Command          string          `json:"command"`
	Status           string          `json:"status"`
	Server           string          `json:"server"`
	Tool             string          `json:"tool"`
	Name             string          `json:"name"`
	Path             string          `json:"path"`
	AggregatedOutput *string         `json:"aggregatedOutput"`
	Result           json.RawMessage `json:"result"`
	Output           json.RawMessage `json:"output"`
	ContentItems     json.RawMessage `json:"contentItems"`
	DurationMS       *int64          `json:"durationMs"`
	Changes          []struct {
		Path string `json:"path"`
		Diff string `json:"diff"`
	} `json:"changes"`
}

func (s *Service) recordRawResponse(p packet) {
	var event struct {
		TurnID     string          `json:"turnId"`
		ResponseID string          `json:"responseId"`
		Usage      *tokenBreakdown `json:"usage"`
	}
	if json.Unmarshal(p.Params, &event) != nil || event.TurnID == "" || event.ResponseID == "" || event.Usage == nil {
		return
	}
	for _, existing := range s.state.UsageHistory {
		if existing.ResponseID == event.ResponseID {
			return
		}
	}
	var window *int64
	if s.state.Usage != nil && s.state.Usage.ModelContextWindow != nil {
		value := *s.state.Usage.ModelContextWindow
		window = &value
	}
	s.state.UsageHistory = append(s.state.UsageHistory, usageStep{
		ResponseID: event.ResponseID, TurnID: event.TurnID, Timestamp: time.Now().UTC(),
		Usage: *event.Usage, ModelContextWindow: window,
	})
}

func (s *Service) recordTraceAction(turnID string, item eventItem) {
	if item.ID != "" {
		defer delete(s.outputSizes, item.ID)
	}
	if turnID == "" || item.ID == "" {
		return
	}
	switch item.Type {
	case "", "userMessage", "agentMessage", "reasoning", "plan", "hookPrompt":
		return
	}
	action := traceAction{
		ItemID: item.ID, TurnID: turnID, Timestamp: time.Now().UTC(), Type: item.Type,
		Title: traceTitle(item), Status: item.Status, DurationMS: item.DurationMS,
	}
	if item.AggregatedOutput != nil {
		size := int64(len(*item.AggregatedOutput))
		action.OutputBytes = &size
	} else if size, ok := s.outputSizes[item.ID]; ok {
		size := size
		action.OutputBytes = &size
	} else {
		action.OutputBytes = rawOutputSize(item)
	}
	for i := range s.state.TraceActions {
		if s.state.TraceActions[i].ItemID == item.ID && s.state.TraceActions[i].TurnID == turnID {
			s.state.TraceActions[i] = action
			return
		}
	}
	s.state.TraceActions = append(s.state.TraceActions, action)
}

func traceTitle(item eventItem) string {
	switch item.Type {
	case "commandExecution":
		return item.Command
	case "mcpToolCall", "dynamicToolCall", "collabAgentToolCall":
		return strings.TrimSpace(item.Server + " / " + item.Tool)
	case "fileChange":
		paths := make([]string, 0, len(item.Changes))
		for _, change := range item.Changes {
			paths = append(paths, change.Path)
		}
		return strings.Join(paths, ", ")
	case "functionCallOutput":
		return item.Name
	case "imageView":
		return item.Path
	case "contextCompaction":
		return "Сжатие контекста"
	default:
		return item.Type
	}
}

func rawOutputSize(item eventItem) *int64 {
	for _, raw := range []json.RawMessage{item.Result, item.Output, item.ContentItems} {
		if len(raw) > 0 && string(raw) != "null" {
			size := int64(len(raw))
			return &size
		}
	}
	if item.Type == "fileChange" {
		size := int64(0)
		for _, change := range item.Changes {
			size += int64(len(change.Diff))
		}
		return &size
	}
	return nil
}
