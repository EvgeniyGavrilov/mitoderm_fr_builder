package agent

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"mitoderm.local/service/internal/figma"
)

// Пишем только этап, время и тип ошибки. Сырые RPC-ошибки могут содержать
// URL, токены и данные макета, поэтому их текст здесь никогда не выводится.
func logFigmaResult(stage string, started time.Time, err error) {
	result := "ok"
	switch {
	case err == nil:
	case errors.Is(err, figma.ErrPending):
		result = "waiting_for_oauth"
	case errors.Is(err, context.DeadlineExceeded):
		result = "timeout"
	case errors.Is(err, context.Canceled):
		result = "canceled"
	default:
		result = fmt.Sprintf("error_type=%T", err)
	}
	log.Printf("[figma] stage=%s result=%s duration_ms=%d", stage, result, time.Since(started).Milliseconds())
}

// Эта обертка не пишет параметры/ответ: они могут содержать credentials и макет.
func figmaCall(ctx context.Context, c *client, method string, params, result any) error {
	started := time.Now()
	log.Printf("[figma] stage=%s result=start", method)
	err := c.call(ctx, method, params, result)
	logFigmaResult(method, started, err)
	return err
}
