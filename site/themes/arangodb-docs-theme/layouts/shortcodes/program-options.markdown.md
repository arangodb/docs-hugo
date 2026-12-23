{{- /* Markdown copy of program-options.html.md, without HTML labels, small
       text and details boxes. Long lists of options are split into a file
       per section (see partials/llms/split.txt). */ -}}
{{- $program := .Get "name" }}
{{- $pageVersion := .Page.Store.Get "versionShort" }}
{{- if not $pageVersion }}
  {{- $pageVersion = (partialCached "version-short.html" .Page.RelPermalink .Page.RelPermalink) }}
{{- end }}
{{- $dataFolderByVersion := index hugo.Data $pageVersion }}
{{- $options := index $dataFolderByVersion $program }}
{{- if not $options }}{{ errorf "Could not find %q in %q data folder" $program $pageVersion }}{{ end }}
{{- $osMap := dict "linux" "Linux" "macos" "macOS" "windows" "Windows" }}
{{- $componentMap := dict "single" "Single Servers" "dbserver" "DB-Servers" "coordinator" "Coordinators" "agent" "Agents" }}
{{- with $options }}
  {{- $optionsMap := dict }}
  {{- range $name, $option := . }}
    {{- $optionsMap = merge $optionsMap (dict ($option.section | default "General") slice) }}
  {{- end }}
  {{- range $name, $option := . }}
    {{- $section := index $optionsMap ($option.section | default "General") }}
    {{- $oses := slice }}
    {{- range $os := $option.os }}
      {{- $oses = $oses | append (index $osMap $os | default $os) }}
    {{- end }}
    {{- $components := slice }}
    {{- range $comp := $option.component }}
      {{- $components = $components | append (index $componentMap $comp | default $comp) }}
    {{- end }}
    {{- $section = $section | append (merge $option (dict "Name" $name "os" $oses "component" $components)) }}
    {{- $optionsMap = merge $optionsMap (dict ($option.section | default "General") $section) }}
  {{- end }}

  {{- $sections := slice }}
  {{- with index $optionsMap "General" }}
    {{- $sections = $sections | append (dict "name" "General" "items" . "markdown" (partial "llms/option-section.txt" (dict "section" . "pageVersion" $pageVersion))) }}
  {{- end }}
  {{- range $name, $section := $optionsMap }}
    {{- if ne $name "General" }}
      {{- $sections = $sections | append (dict "name" $name "items" $section "markdown" (partial "llms/option-section.txt" (dict "section" $section "pageVersion" $pageVersion))) }}
    {{- end }}
  {{- end }}
{{- partial "llms/split.txt" (dict "page" $.Page "kind" "options" "level" "##" "sections" $sections "data" $options "dataName" (printf "%s.json" $program) "noun" "options") }}
{{- end }}

{{- define "_partials/llms/option-section.txt" }}
{{- $pageVersion := .pageVersion }}
{{- range $option := .section }}

### `--{{ $option.Name }}`
{{- with $option.introducedIn }}

Introduced in: {{ delimit . ", " }}
{{- end }}
{{- with $option.deprecatedIn }}

Deprecated in: {{ delimit . ", " }}
{{- end }}
{{- $badges := slice }}
{{- if $option.experimental }}
  {{- $badges = $badges | append "Experimental" }}
{{- end }}
{{- if or (eq $pageVersion "3.10") (eq $pageVersion "3.11") }}{{/* Only one Edition v3.12.5+ */}}
  {{- if $option.enterpriseOnly }}
    {{- $badges = $badges | append "Enterprise Edition" }}
  {{- end }}
{{- end }}
{{- with $badges }}

Labels: **{{ delimit . "**, **" }}**
{{- end }}

**Type**: {{ $option.type }}

{{ strings.TrimSpace $option.description }}
{{- if and (ne $option.requiresValue true) (ne $option.category "command") }}

This option can be specified without a value to enable it.
{{- end }}
{{- if eq $option.category "command" }}

This is a command, no value needs to be specified. The process terminates after executing the command.
{{- end }}
{{- /* Commands have no "default" attribute and empty strings/arrays should be omitted */}}
{{- if and (ne $option.category "command") (ne $option.default "") (ne $option.default slice) }}
  {{- if $option.dynamic }}

Default: _dynamic_ (e.g. `{{ string $option.default }}`)
  {{- else }}{{/* if $option.type is a vector, don't print e.g. [info info] as that is not how it would be set by users */}}

Default: `{{ string (index (slice | append $option.default) 0) }}`
  {{- end }}
{{- end }}
{{- with $option.values }}

{{ strings.TrimSpace . }}
{{- end }}
{{- if or (eq $pageVersion "3.10") (eq $pageVersion "3.11") }}{{/* No Windows/macOS in 3.12+ */}}
  {{- with $option.os }}
    {{- if lt (len .) 3 }}{{/* needs to be equal to the total number of possible OSes */}}

Available on {{ delimit . ", " " and " }} only.
    {{- end }}
  {{- end }}
{{- end }}
{{- with $option.component }}
  {{- if lt (len .) 4 }}{{/* needs to be equal to the total number of possible components */}}

Effective on {{ delimit . ", " " and " }} only.
  {{- end }}
{{- end }}
{{- with $option.longDescription }}

Details:

{{ strings.TrimSpace . }}
{{- end }}
{{ end }}
{{- end }}
