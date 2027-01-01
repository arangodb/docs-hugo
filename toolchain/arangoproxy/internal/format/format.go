package format

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math"
	"regexp"
	"strings"

	"github.com/arangodb/docs/migration-tools/arangoproxy/internal/utils"
	"github.com/dlclark/regexp2"
)

/*
	Functions to reformat inputs/outputs
*/

func AdjustCodeForArangosh(code string) string {
	out := ""
	hide := false
	buffer := []string{}

	code = fmt.Sprintf("%s\nprint(%q);\n\n\n\n", code, utils.MarkerEOF)

	code = strings.ReplaceAll(code, "\r\n", "\n")
	re := regexp.MustCompile(`(?m)}\n *catch`)
	code = re.ReplaceAllString(code, "} catch")

	lines := strings.Split(code, "\n")

	for _, line := range lines {
		// An AQL example is a single __docsQuery(db._query("...")) or
		// db._explain("...") line (see AQLFormatter). The JavaScript rewrites
		// below must not change the text of the query.
		trimmed := strings.TrimLeft(line, " \t~")
		isQuery := strings.HasPrefix(trimmed, "__docsQuery(db._query(") || strings.HasPrefix(trimmed, "db._explain(")

		if !isQuery {
			re := regexp.MustCompile(`(?m)let |const `)
			line = re.ReplaceAllString(line, "var ")

			assertRE := regexp2.MustCompile(`(?m)(?<=assert\().*(?=\))`, 0) // Replace all asserts args with String args because we want to eval() assert args
			if assertArgs, _ := assertRE.FindStringMatch(line); assertArgs != nil {
				args := strings.ReplaceAll(assertArgs.String(), "\"", "`")
				args = strings.ReplaceAll(args, "'", "`")

				line = fmt.Sprintf("assert(%s, '%s');\n", args, args)
			}
		}

		tildeRE := regexp.MustCompile(`(?m)^\s*~`)

		if hide && !tildeRE.MatchString(line) {
			hide = false
			hiddenCode := strings.Join(buffer, "\n")
			out = fmt.Sprintf("%s\nprint(%q)\n%s\nprint(%q);\n%s", out, utils.MarkerHideStart, hiddenCode, utils.MarkerHideEnd, line)
			buffer = []string{}
			continue
		}

		if tildeRE.MatchString(line) || hide {
			hide = true
			line = tildeRE.ReplaceAllString(line, "")
			buffer = append(buffer, line)
			continue
		}

		out = fmt.Sprintf("%s\n%s", out, line)
	}
	return out
}

/*
	Custom formatters
*/

/*
	JS Formatter
*/

/*
	Curl Formatter
*/

type CurlFormatter struct {
}

func (formatter CurlFormatter) FormatCommand(code string) string {
	multiLineRE := regexp.MustCompile(`(?m)[+]\s*\n*`)
	allMultiLines := multiLineRE.FindAllString(code, -1)
	for _, multiLine := range allMultiLines {
		noMoreMultiline := strings.ReplaceAll(multiLine, "\n", "")
		code = strings.Replace(code, multiLine, noMoreMultiline, -1)
	}

	return code
}

// The requests and responses between their markers, without the markers
var curlRequestRE = regexp.MustCompile(`(?s)` + regexp.QuoteMeta(utils.MarkerRequest) + `(.*?)` + regexp.QuoteMeta(utils.MarkerRequestEnd))
var curlResponseRE = regexp.MustCompile(`(?s)` + regexp.QuoteMeta(utils.MarkerResponse) + `(.*?)` + regexp.QuoteMeta(utils.MarkerResponseEnd))

func (formatter CurlFormatter) FormatCurlOutput(arangoOutput, renderOption string) (input, output string, err error) {
	for _, match := range curlRequestRE.FindAllStringSubmatch(arangoOutput, -1) {
		input = fmt.Sprintf("%s\n%s\n", input, match[1])
	}

	for _, match := range curlResponseRE.FindAllStringSubmatch(arangoOutput, -1) {
		output = fmt.Sprintf("%s\n%s\n", output, match[1])
	}

	return input, output, nil
}

/*
	AQL Formatter
*/

type AQLFormatter struct{}

// jsStringLiteral encodes s as a JavaScript string literal. A JSON string is
// also a valid JavaScript string literal, but Go's encoder escapes <, > and &
// as numeric escapes by default, which would make a named capturing group such
// as (?<name>...) unreadable in the injected code and in the logs. U+2028 and
// U+2029 are escaped either way, so the result stays a safe single-line literal.
func jsStringLiteral(s string) string {
	var buf bytes.Buffer
	encoder := json.NewEncoder(&buf)
	encoder.SetEscapeHTML(false)
	if err := encoder.Encode(s); err != nil {
		return `""`
	}
	return strings.TrimSuffix(buf.String(), "\n")
}

// The query is passed to arangosh as a JavaScript string literal, not as a
// template literal, so that the query reaches the server exactly as written in
// the example: backslashes are the ones AQL sees, and `${...}` and backticks
// carry no special meaning.
//
// The query options are the `options` object of the request body (sub-options
// like `maxRuntime` or `optimizer`). arangosh's db._query() and db._explain()
// send their third argument as this object.
//
// With explain set, the execution plan is printed (without terminal colors)
// instead of running the query. The query options are forwarded so that they
// can affect the plan, and so that features that need to be enabled with an
// option can be explained.
func (formatter AQLFormatter) FormatRequestCode(code string, bindVars, queryOptions map[string]interface{}, explain bool) string {
	if explain {
		explainOptions := map[string]interface{}{}
		for key, value := range queryOptions {
			explainOptions[key] = value
		}
		explainOptions["colors"] = false
		return fmt.Sprintf("db._explain(%s, %s, %s);", jsStringLiteral(code), jsonValue(bindVars), jsonValue(explainOptions))
	}

	commands := fmt.Sprintf("__docsQuery(db._query(%s", jsStringLiteral(code))
	if len(bindVars) != 0 || len(queryOptions) != 0 {
		commands = fmt.Sprintf("%s, %s", commands, jsonValue(bindVars))
	}
	if len(queryOptions) != 0 {
		commands = fmt.Sprintf("%s, %s", commands, jsonValue(queryOptions))
	}

	// __docsQuery() (see common.js) returns the result and prints the warnings
	commands = commands + "));"
	return commands
}

// jsonValue encodes a map as a JSON object, which is also a JavaScript object
// literal. Keys are sorted, so the result is deterministic. A nil or empty map
// becomes {}.
func jsonValue(value map[string]interface{}) string {
	if len(value) == 0 {
		return "{}"
	}
	var buf bytes.Buffer
	encoder := json.NewEncoder(&buf)
	encoder.SetEscapeHTML(false)
	if err := encoder.Encode(value); err != nil {
		return "{}"
	}
	return strings.TrimSuffix(buf.String(), "\n")
}

/*
	Openapi Formatter
*/

type OpenapiFormatter struct{}

// Admonition shortcodes of the docs theme. They have no equivalent in plain
// Markdown, so they are converted to blockquotes with an uppercase label for
// the machine-readable OpenAPI specifications. The comment shortcode renders
// nothing, therefore its body is dropped.
var admonitionShortcodes = []string{"warning", "info", "danger", "tip", "security", "comment"}

// One expression per shortcode because Go's regexp package has no
// backreferences. Each one swallows the indentation of the opening marker and
// the blank lines around both markers so that the blockquote can be placed as
// a stand-alone block.
var admonitionREs = func() map[string]*regexp.Regexp {
	res := make(map[string]*regexp.Regexp, len(admonitionShortcodes))
	for _, admonition := range admonitionShortcodes {
		res[admonition] = regexp.MustCompile(`(?s)(?:[ \t]*\n)*([ \t]*)\{\{<\s*` + admonition +
			`\s*>\}\}[ \t]*\n?(.*?)\n?[ \t]*\{\{<\s*/\s*` + admonition + `\s*>\}\}[ \t]*\n?(?:[ \t]*\n)*`)
	}
	return res
}()

var admonitionOpeningRE = regexp.MustCompile(`\{\{<\s*(?:` + strings.Join(admonitionShortcodes, "|") + `)\s*>\}\}`)

var shortcodeRE = regexp.MustCompile(`\{\{[<%].*?[>%]\}\}`)

// EditDescriptions converts the admonitions of every description and summary
// of an OpenAPI specification to Markdown and adds the version remarks of the
// x-introduced-in, x-deprecated-in, and x-removed-in extensions to the
// descriptions, modifying the specification in place
func (formatter OpenapiFormatter) EditDescriptions(node interface{}) {
	switch typed := node.(type) {
	case map[string]interface{}:
		for key, value := range typed {
			if text, isText := value.(string); isText {
				if key == "description" || key == "summary" {
					typed[key] = ConvertAdmonitions(text)
				}
				continue
			}
			formatter.EditDescriptions(value)
		}
		AddVersionRemarks(typed)
	case []interface{}:
		for _, value := range typed {
			formatter.EditDescriptions(value)
		}
	}
}

// The OpenAPI extensions for version remarks of whole elements (operations,
// parameters, responses, schemas) with their labels, in the order they are
// rendered in. Each is a list of releases like "v3.12.16 (API v1.1-3)". The
// Hugo render hook validates them and renders them for the HTML output via the
// version-remark.html partial, which may look different.
var versionRemarkExtensions = []struct{ key, label string }{
	{"x-introduced-in", "Introduced in"},
	{"x-deprecated-in", "Deprecated in"},
	{"x-removed-in", "Removed in"},
}

// AddVersionRemarks prepends the version remarks of an OpenAPI element to its
// description, like "<small>Introduced in: v3.12.16 (API v1.1-3)</small>", so
// that they show in tools like Swagger UI. The extensions are kept for tools
// that parse them. The element gets a description if it has none.
func AddVersionRemarks(element map[string]interface{}) {
	remarks := []string{}
	for _, extension := range versionRemarkExtensions {
		list, isList := element[extension.key].([]interface{})
		if !isList || len(list) == 0 {
			continue
		}
		releases := make([]string, 0, len(list))
		for _, release := range list {
			releases = append(releases, fmt.Sprint(release))
		}
		remarks = append(remarks, fmt.Sprintf("<small>%s: %s</small>", extension.label, strings.Join(releases, ", ")))
	}
	if len(remarks) == 0 {
		return
	}
	if description, _ := element["description"].(string); description != "" {
		remarks = append(remarks, description)
	}
	element["description"] = strings.Join(remarks, "\n\n")
}

// LeftoverShortcodes returns the Hugo shortcodes that remain in a specification
// after the conversion, without duplicates. Shortcodes are meaningless outside
// of Hugo and must not end up in the OpenAPI specification files, so callers
// are expected to report them as an error.
func (formatter OpenapiFormatter) LeftoverShortcodes(node interface{}) []string {
	found := []string{}
	seen := make(map[string]bool)
	walkStrings(node, func(text string) {
		for _, shortcode := range shortcodeRE.FindAllString(text, -1) {
			if !seen[shortcode] {
				seen[shortcode] = true
				found = append(found, shortcode)
			}
		}
	})
	return found
}

func walkStrings(node interface{}, visit func(text string)) {
	switch typed := node.(type) {
	case map[string]interface{}:
		for _, value := range typed {
			walkStrings(value, visit)
		}
	case []interface{}:
		for _, value := range typed {
			walkStrings(value, visit)
		}
	case string:
		visit(typed)
	}
}

// ConvertAdmonitions replaces the admonition shortcodes of a Markdown text with
// blockquotes. The body of an admonition can span multiple paragraphs and
// contain arbitrary Markdown, including indented code blocks and nested
// admonitions. Texts without admonitions are returned unchanged.
func ConvertAdmonitions(text string) string {
	converted := false
	for {
		convertedAny := false
		for _, admonition := range admonitionShortcodes {
			match := findInnermostAdmonition(admonitionREs[admonition], text)
			if match == nil {
				continue
			}
			text = text[:match[0]] + admonitionBlockquote(admonition, text, match) + text[match[1]:]
			convertedAny, converted = true, true
		}
		if !convertedAny {
			break
		}
	}
	if !converted {
		return text
	}
	return strings.Trim(text, "\n")
}

// findInnermostAdmonition returns the first match whose body contains no
// admonition of its own, so that nested admonitions are converted inside out
func findInnermostAdmonition(re *regexp.Regexp, text string) []int {
	for _, match := range re.FindAllStringSubmatchIndex(text, -1) {
		if !admonitionOpeningRE.MatchString(text[match[4]:match[5]]) {
			return match
		}
	}
	return nil
}

// admonitionBlockquote renders the admonition that match locates in text as a
// Markdown blockquote, surrounded by blank lines to keep it separate from
// adjacent paragraphs. Comments are dropped, leaving only the separation.
func admonitionBlockquote(admonition, text string, match []int) string {
	spacing, body := text[match[2]:match[3]], text[match[4]:match[5]]

	// The whitespace in front of the opening marker is only indentation if the
	// marker starts a line, otherwise it separates it from preceding text
	startsLine := match[0] == 0 || strings.Contains(text[match[0]:match[2]], "\n")
	indent := ""
	if startsLine {
		indent = spacing
	}

	if admonition == "comment" {
		if startsLine || strings.Contains(text[match[5]:match[1]], "\n") {
			return "\n\n"
		}
		return spacing
	}

	lines := deindentLines(strings.Split(body, "\n"))
	quoted := make([]string, 0, len(lines)+2)
	quoted = append(quoted, indent+"> **"+strings.ToUpper(admonition)+"**", indent+">")
	for _, line := range lines {
		if line == "" {
			quoted = append(quoted, indent+">")
		} else {
			quoted = append(quoted, indent+"> "+line)
		}
	}
	return "\n\n" + strings.Join(quoted, "\n") + "\n\n"
}

// deindentLines removes the common leading whitespace from the body of an
// admonition, like the .InnerDeindent of Hugo does, and normalizes the
// remaining leading whitespace to spaces
func deindentLines(lines []string) []string {
	remove := math.MaxInt
	for _, line := range lines {
		columns, rest := splitIndent(line)
		if rest != "" && columns < remove {
			remove = columns
		}
	}

	for i, line := range lines {
		columns, rest := splitIndent(line)
		if rest == "" {
			lines[i] = ""
			continue
		}
		lines[i] = strings.Repeat(" ", columns-remove) + rest
	}
	return lines
}

// splitIndent separates the leading whitespace of a line from the rest and
// returns how many columns it spans. Tabs advance to the next multiple of four
// columns, the tab size that Markdown assumes for indented code blocks. The
// returned rest is empty for lines that only consist of whitespace.
func splitIndent(line string) (columns int, rest string) {
	for i := 0; i < len(line); i++ {
		switch line[i] {
		case ' ':
			columns++
		case '\t':
			columns += 4 - columns%4
		default:
			return columns, line[i:]
		}
	}
	return columns, ""
}
