{{- /* Markdown copy of error-codes.html.md, without the HTML anchors and
       paragraphs */ -}}
{{- $pageVersion := .Page.Store.Get "versionShort" }}
{{- if not $pageVersion }}
  {{- $pageVersion = (partialCached "version-short.html" .Page.RelPermalink .Page.RelPermalink) }}
{{- end }}
{{- $data := index (index hugo.Data $pageVersion) "errors" }}
{{- range $data }}
{{- if index . "group" }}

### {{ .group }}
{{ else }}

#### {{ .code }} - {{ .name }}

{{ strings.TrimSpace .desc }}
{{ end }}
{{- end }}
