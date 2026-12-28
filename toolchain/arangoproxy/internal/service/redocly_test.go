package service

import (
	"encoding/json"
	"testing"
)

func TestRedoclyResultFormat(t *testing.T) {
	output := `{
  "totals": { "errors": 3, "warnings": 1, "ignored": 0 },
  "problems": [
    { "ruleId": "struct", "severity": "error", "message": "Invalid type.",
      "location": [{ "pointer": "#/paths/~1_api~1version/get/x~0y" }] },
    { "ruleId": "operation-2xx-response", "severity": "warn", "message": "No 2XX.",
      "location": [{ "pointer": "#/paths/~1_api~1view/post" }] },
    { "ruleId": "no-location", "severity": "error", "message": "Other.", "location": [] }
  ]
}`
	var result redoclyResult
	if err := json.Unmarshal([]byte(output), &result); err != nil {
		t.Fatal(err)
	}

	want := "struct: Invalid type.\n  at #/paths//_api/version/get/x~y\n" +
		"no-location: Other.\n... and 1 more\n"
	if got := result.format("error", result.Totals.Errors); got != want {
		t.Errorf("errors: got %q, want %q", got, want)
	}

	want = "operation-2xx-response: No 2XX.\n  at #/paths//_api/view/post\n"
	if got := result.format("warn", result.Totals.Warnings); got != want {
		t.Errorf("warnings: got %q, want %q", got, want)
	}
}
