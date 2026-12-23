{{- /* Markdown copy of metrics.html.md, without HTML line breaks and small
       text. Long lists of metrics are split into a file per category (see
       partials/llms/split.txt). */ -}}
{{- $pageVersion := .Page.Store.Get "versionShort" }}
{{- if not $pageVersion }}
  {{- $pageVersion = (partialCached "version-short.html" .Page.RelPermalink .Page.RelPermalink) }}
{{- end }}
{{- $allMetricsFile := index (index hugo.Data $pageVersion) "allMetrics" }}
{{- if not $allMetricsFile }}{{ errorf "Could not find %q in %q data folder" "allMetrics" $pageVersion }}{{ end }}
{{- $metricGroups := newScratch }}
{{- range $metric := $allMetricsFile }}
  {{- $metricsFromCategory := index ($metricGroups.Get "metrics") $metric.category | default slice }}
  {{- $metricGroups.SetInMap "metrics" $metric.category ($metricsFromCategory | append $metric) }}
{{- end }}
{{- $sections := slice }}
{{- range $category, $metricGroup := $metricGroups.Get "metrics" }}
  {{- $sections = $sections | append (dict "name" $category "items" $metricGroup "markdown" (partial "llms/metric-section.txt" $metricGroup)) }}
{{- end }}
{{- partial "llms/split.txt" (dict "page" .Page "kind" "metrics" "level" "###" "sections" $sections "data" $allMetricsFile "dataName" "allMetrics.json" "noun" "metrics") }}

{{- define "_partials/llms/metric-section.txt" }}
{{- $componentMap := dict "single" "Single Servers" "dbserver" "DB-Servers" "coordinator" "Coordinators" "agent" "Agents" }}
{{- range $metric := . }}

#### {{ strings.TrimRight " ." (replaceRE "[\\s]*?[\\r\\n]+" " " $metric.help) }}

{{ if eq $metric.type "histogram" -}}
- `{{ $metric.name }}` (basename)
- `{{ $metric.name }}_bucket`
- `{{ $metric.name }}_sum`
- `{{ $metric.name }}_count`
{{- else if eq $metric.type "summary" -}}
- `{{ $metric.name }}` (basename)
- `{{ $metric.name }}_sum`
- `{{ $metric.name }}_count`
{{- else -}}
`{{ $metric.name }}`
{{- end }}

{{ strings.TrimSpace $metric.description }}
{{- with $metric.introducedIn }}

Introduced in: v{{ . }}
{{- end }}
{{- with $metric.renamedFrom }}

Renamed from: `{{ . }}`
{{- end }}
{{- $components := slice }}
{{- range $comp := $metric.exposedBy }}
  {{- $components = $components | append (index $componentMap $comp | default $comp) }}
{{- end }}

| Type | Unit | Complexity | Exposed by |
|:-----|:-----|:-----------|:-----------|
| {{ $metric.type }} | {{ $metric.unit }} | {{ $metric.complexity }} | {{ delimit $components ", " " and " }} |
{{- with $metric.threshold }}

**Threshold:**
{{ strings.TrimSpace . }}
{{- end }}
{{- with $metric.troubleshoot }}

**Troubleshoot:**
{{ strings.TrimSpace . }}
{{- end }}
{{ end -}}
{{- end }}
