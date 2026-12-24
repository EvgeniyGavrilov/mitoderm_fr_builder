package agent

type tokenBreakdown struct {
	InputTokens           int64 `json:"inputTokens"`
	CachedInputTokens     int64 `json:"cachedInputTokens"`
	CacheWriteInputTokens int64 `json:"cacheWriteInputTokens"`
	OutputTokens          int64 `json:"outputTokens"`
	ReasoningOutputTokens int64 `json:"reasoningOutputTokens"`
	TotalTokens           int64 `json:"totalTokens"`
}

type tokenUsage struct {
	Total              tokenBreakdown `json:"total"`
	Last               tokenBreakdown `json:"last"`
	ModelContextWindow *int64         `json:"modelContextWindow"`
}

// Last input includes Codex instructions, tool schemas, history and tool results.
func contextTokens(usage *tokenUsage) *int64 {
	if usage == nil {
		return nil
	}
	value := usage.Last.InputTokens + usage.Last.OutputTokens
	return &value
}
