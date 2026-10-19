package agent

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"strings"
	"sync"
	"time"

	"mitoderm.local/service/internal/figma"
)

const figmaServer = "figma_preview"

// MCP — одна реализация Provider. UI и общий сценарий не знают о RPC Codex.
type figmaMCP struct {
	mu       sync.Mutex
	service  *Service
	reloaded bool
}

var _ figma.Provider = (*figmaMCP)(nil)

func (p *figmaMCP) Login(ctx context.Context) (address string, failure error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	started := time.Now()
	defer func() { logFigmaResult("login", started, failure) }()
	s := p.service
	if s.home == "" {
		return "", errors.New("personal CODEX_HOME required")
	}
	s.mu.Lock()
	busy := s.state.Busy
	s.mu.Unlock()
	if busy {
		return "", errors.New("agent busy")
	}
	c, err := s.accountClient(ctx)
	if err != nil {
		return "", err
	}
	var result struct {
		URL string `json:"authorizationUrl"`
	}
	err = figmaCall(ctx, c, "mcpServer/oauth/login", map[string]any{"name": figmaServer, "timeoutSecs": 300}, &result)
	p.reloaded = false
	return result.URL, err
}
func (p *figmaMCP) Email(ctx context.Context) (email string, failure error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	started := time.Now()
	defer func() { logFigmaResult("identity", started, failure) }()
	s := p.service
	if s.home == "" {
		return "", figma.ErrPending
	}
	c, err := s.accountClient(ctx)
	if err != nil {
		return "", err
	}
	// Наличие токена еще не доказывает личность: после OAuth вызываем whoami.
	var result struct {
		Data []struct {
			Name string `json:"name"`
			Auth string `json:"authStatus"`
		} `json:"data"`
		Next *string `json:"nextCursor"`
	}
	cursor := ""
	seen := map[string]bool{}
	authorized := false
	for {
		params := map[string]any{"limit": 100, "detail": "toolsAndAuthOnly"}
		if cursor != "" {
			params["cursor"] = cursor
		}
		if err = figmaCall(ctx, c, "mcpServerStatus/list", params, &result); err != nil {
			return "", err
		}
		for _, server := range result.Data {
			if server.Name == figmaServer {
				log.Printf("[figma] stage=status profile_found=true oauth=%t", server.Auth == "oAuth")
			}
			if server.Name == figmaServer && server.Auth == "oAuth" {
				authorized = true
			}
		}
		if result.Next == nil || *result.Next == "" {
			break
		}
		cursor = *result.Next
		if seen[cursor] {
			return "", errors.New("repeated MCP cursor")
		}
		seen[cursor] = true
	}
	if !authorized {
		return "", figma.ErrPending
	}
	if !p.reloaded {
		if err = figmaCall(ctx, c, "config/mcpServer/reload", map[string]any{}, nil); err != nil {
			return "", err
		}
		p.reloaded = true
	}
	tool, err := p.tool(ctx, "whoami", map[string]any{})
	if err != nil {
		return "", err
	}
	email, err = figmaEmail(tool)
	if err != nil {
		log.Printf("[figma] stage=parse_whoami result=email_missing structured_bytes=%d text_blocks=%d", len(tool.Structured), len(tool.Content))
	} else {
		log.Print("[figma] stage=parse_whoami result=email_found")
	}
	return email, err
}
func (p *figmaMCP) Check(ctx context.Context, target figma.Target) (failure error) {
	started := time.Now()
	defer func() { logFigmaResult("check_access", started, failure) }()
	args := map[string]any{"fileKey": target.FileKey}
	if target.NodeID != "" {
		args["nodeId"] = target.NodeID
	}
	_, err := p.tool(ctx, "get_metadata", args)
	return err
}

type figmaToolResult struct {
	Raw        json.RawMessage `json:"-"`
	IsError    bool            `json:"isError"`
	Structured json.RawMessage `json:"structuredContent"`
	Content    []struct {
		Text string `json:"text"`
	} `json:"content"`
}

func (p *figmaMCP) tool(ctx context.Context, name string, args map[string]any) (figmaToolResult, error) {
	s := p.service
	s.mu.Lock()
	busy := s.state.Busy
	account := s.state.Account
	s.mu.Unlock()
	if busy {
		return figmaToolResult{}, errors.New("agent busy")
	}
	if account == nil {
		return figmaToolResult{}, errors.New("sign in to OpenAI first")
	}
	// Создание thread не запускает turn или модель. Используем текущую беседу.
	if err := s.connect(ctx); err != nil {
		return figmaToolResult{}, err
	}
	s.mu.Lock()
	thread := s.state.ThreadID
	c := s.client
	s.mu.Unlock()
	var result figmaToolResult
	var raw json.RawMessage
	err := figmaCall(ctx, c, "mcpServer/tool/call", map[string]any{"threadId": thread, "server": figmaServer, "tool": name, "arguments": args}, &raw)
	if err == nil {
		err = json.Unmarshal(raw, &result)
		result.Raw = raw
	}
	if err == nil {
		log.Printf("[figma] stage=tool_response tool=%s is_error=%t content_blocks=%d structured_bytes=%d", name, result.IsError, len(result.Content), len(result.Structured))
	}
	if err == nil && result.IsError {
		err = fmt.Errorf("Figma tool %s failed", name)
	}
	if err == nil && len(result.Content) == 0 && len(result.Structured) == 0 {
		err = errors.New("empty Figma response")
	}
	return result, err
}
func figmaEmail(result figmaToolResult) (string, error) {
	values := []string{string(result.Structured)}
	for _, content := range result.Content {
		values = append(values, content.Text)
	}
	for _, value := range values {
		// Некоторые MCP-ответы содержат JSON внутри текстового fenced-блока.
		value = strings.TrimSpace(value)
		value = strings.TrimPrefix(value, "```json")
		value = strings.TrimPrefix(value, "```")
		value = strings.TrimSuffix(value, "```")
		var identity struct {
			Email  string `json:"email"`
			Whoami *struct {
				Email string `json:"email"`
			} `json:"whoami"`
		}
		if json.Unmarshal([]byte(value), &identity) == nil {
			// Официальный ответ оборачивает данные пользователя в whoami.
			// Корневой email сохраняем для совместимости с прежними ответами.
			if identity.Whoami != nil {
				identity.Email = identity.Whoami.Email
			}
			if identity.Email != "" {
				return strings.TrimSpace(identity.Email), nil
			}
		}
	}
	return "", errors.New("whoami did not return email")
}

// Read вызывается замыканием только при последующем выполнении источника, не при добавлении.
func (p *figmaMCP) Read(ctx context.Context, target figma.Target, options figma.Options) (string, error) {
	args := map[string]any{"fileKey": target.FileKey}
	if target.NodeID != "" {
		args["nodeId"] = target.NodeID
	}
	results := map[string]json.RawMessage{}
	tools := []struct {
		name    string
		enabled bool
	}{{"get_design_context", options.DesignContext}, {"get_screenshot", options.Screenshot}, {"get_metadata", options.Metadata}, {"get_variable_defs", options.Variables}}
	for _, tool := range tools {
		if !tool.enabled {
			continue
		}
		toolArgs := map[string]any{}
		for key, value := range args {
			toolArgs[key] = value
		}
		if tool.name == "get_screenshot" {
			toolArgs["enableBase64Response"] = true
		}
		result, err := p.tool(ctx, tool.name, toolArgs)
		if err != nil {
			return "", err
		}
		results[tool.name] = result.Raw
	}
	data, err := json.Marshal(results)
	return string(data), err
}
