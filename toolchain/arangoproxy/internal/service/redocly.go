package service

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"strings"

	"github.com/arangodb/docs/migration-tools/arangoproxy/internal/models"
)

// redoclyConfig defines which rules are errors, warnings, or off
const redoclyConfig = "/home/redocly.yaml"

// redoclyResult is the relevant part of the output of redocly lint --format json
type redoclyResult struct {
	Totals struct {
		Errors   int `json:"errors"`
		Warnings int `json:"warnings"`
	} `json:"totals"`
	Problems []redoclyProblem `json:"problems"`
}

type redoclyProblem struct {
	RuleID   string `json:"ruleId"`
	Severity string `json:"severity"` // error or warn
	Message  string `json:"message"`
	Location []struct {
		Pointer string `json:"pointer"`
	} `json:"location"`
}

// format returns the problems of a severity as text for the build report. The
// JSON pointers are used as location because the line numbers refer to the
// generated file. Redocly limits the number of problems but not the totals.
func (result redoclyResult) format(severity string, total int) string {
	var out strings.Builder
	count := 0
	for _, problem := range result.Problems {
		if problem.Severity != severity {
			continue
		}
		count++
		fmt.Fprintf(&out, "%s: %s\n", problem.RuleID, problem.Message)
		if len(problem.Location) > 0 {
			pointer := strings.NewReplacer("~1", "/", "~0", "~").Replace(problem.Location[0].Pointer)
			fmt.Fprintf(&out, "  at %s\n", pointer)
		}
	}
	if total > count {
		fmt.Fprintf(&out, "... and %d more\n", total-count)
	}
	return out.String()
}

// lintOpenapiFile validates an OpenAPI file with the Redocly CLI and adds the
// result to the build report. Returns an error if the file is invalid or if it
// can't be validated, but not if there are only warnings.
func lintOpenapiFile(path, version, title string) error {
	name := strings.TrimSpace(version + " " + title)

	cmd := exec.Command("redocly", "lint", "--config", redoclyConfig, "--format", "json", path)
	cmd.Env = append(os.Environ(), "REDOCLY_TELEMETRY=off", "REDOCLY_SUPPRESS_UPDATE_NOTICE=true")
	var out, er bytes.Buffer
	cmd.Stdout = &out
	cmd.Stderr = &er
	err := cmd.Run()

	var result redoclyResult
	if jsonErr := json.Unmarshal(out.Bytes(), &result); jsonErr != nil || (err != nil && result.Totals.Errors == 0) {
		// Not installed, invalid configuration, etc.
		if err == nil {
			err = fmt.Errorf("unexpected output: %w", jsonErr)
		}
		message := fmt.Sprintf("Failed to run redocly: %v\n%s%s", err, out.String(), er.String())
		models.Logger.Printf("[ERROR] %s: %s", name, message)
		models.Logger.Error("OpenAPI", version, title, "", message)
		models.Logger.Summary("- %s ❌", name)
		return fmt.Errorf("failed to run redocly for %s: %w", name, err)
	}

	errorCount, warningCount := result.Totals.Errors, result.Totals.Warnings
	models.Logger.Printf("%s: %d error(s), %d warning(s)", path, errorCount, warningCount)
	if warningCount > 0 {
		message := fmt.Sprintf("%d OpenAPI validation warning(s):\n%s", warningCount, result.format("warn", warningCount))
		models.Logger.Printf("%s", message)
		models.Logger.Issue("warning", "OpenAPI", version, title, "", message)
	}
	if errorCount > 0 {
		message := fmt.Sprintf("%d OpenAPI validation error(s):\n%s", errorCount, result.format("error", errorCount))
		models.Logger.Printf("%s", message)
		models.Logger.Error("OpenAPI", version, title, "", message)
		models.Logger.Summary("- %s ❌", name)
		return errors.New("redocly validation failed for " + name)
	}
	models.Logger.Summary("- %s ✓", name)
	return nil
}
