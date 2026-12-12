package agent

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestContextInput(t *testing.T) {
	raw := json.RawMessage(`{"componentId":"Intro","version":"v1","prompts":["Сохрани RTL"]}`)
	input, err := formatAgentInput("Измени заголовок", raw)
	if err != nil || !strings.Contains(input, "Контекст выбранного компонента") || !strings.Contains(input, "Сохрани RTL") || !strings.Contains(input, "Запрос пользователя:\nИзмени заголовок") {
		t.Fatal(input, err)
	}
	plain, err := formatAgentInput("hello", nil)
	if err != nil || plain != "hello" {
		t.Fatal(plain, err)
	}
	for _, invalid := range []string{`[]`, `"text"`, `{"prompts":[1]}`} {
		if _, err := formatAgentInput("hello", json.RawMessage(invalid)); err == nil {
			t.Fatal("accepted", invalid)
		}
	}
}

func TestTranslationContextInput(t *testing.T) {
	raw := json.RawMessage(`{"translation":{"id":"[\"footer.company\",\"Company\",\"Компания\",\"החברה\"]","key":"footer.company","targetLanguage":"ru","values":{"en":"Company","ru":"Черновик","he":"החברה"}},"prompts":[]}`)
	input, err := formatAgentInput("Предложи более короткий вариант", raw)
	if err != nil {
		t.Fatal(err)
	}
	for _, expected := range []string{"Контекст перевода", "footer.company", "Черновик", "targetLanguage", "не изменяй файлы", "Запрос пользователя:\nПредложи более короткий вариант"} {
		if !strings.Contains(input, expected) {
			t.Fatalf("missing %q in %s", expected, input)
		}
	}
}
