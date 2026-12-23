{{- /* Markdown copy: the keys as code, joined by " + " */ -}}
{{- $keys := slice -}}
{{- range split (.Get 0) " " }}{{ $keys = $keys | append (printf "`%s`" .) }}{{ end -}}
{{- delimit $keys " + " -}}
