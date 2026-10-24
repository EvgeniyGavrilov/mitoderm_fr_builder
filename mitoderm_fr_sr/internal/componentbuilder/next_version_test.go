package componentbuilder

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestNextVersionUsesAllFoldersNotSelectedVersion(t *testing.T) {
	root := configuredManagementFixture(t)
	writeBuilderFile(t, root, "workspace/blocks/component_old/v10/Component.tsx", "export {}")
	version, err := NextVersion(root, "component_old")
	if err != nil || version != "v11" {
		t.Fatal(version, err)
	}
	w := httptest.NewRecorder()
	NewHandler(root).PrepareVersionHTTP(w, httptest.NewRequest("GET", "/prepare?componentId=component_old", nil))
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"nextVersion":"v11"`) {
		t.Fatal(w.Code, w.Body.String())
	}
}
