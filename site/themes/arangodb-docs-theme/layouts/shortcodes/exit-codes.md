{{- $pageVersion := partial "arangodb-data-version.html" .Page }}
{{- $dataFolderByVersion := index hugo.Data $pageVersion }}
{{- $data := index $dataFolderByVersion "exitcodes" }}
{{- $basePage := .Page.RelPermalink }}
{{- range $data }}
{{- if index . "group" }}

### {{ .group }}

{{ else }}
<a name="{{ .code }}" id="{{ .code }}"></a>

#### {{ .code }} - {{ .name }} {#{{ .name }}}

<p>{{ .desc }}</p>
{{- end }}
{{- end }}
