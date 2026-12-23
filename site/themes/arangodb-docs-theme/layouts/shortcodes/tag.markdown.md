{{- /* Markdown copy: the labels in one line */ -}}
{{- $labels := slice -}}
{{- range .Params }}{{ $labels = $labels | append (printf "**%s**" .) }}{{ end -}}
{{- printf "Labels: %s" (delimit $labels ", ") -}}
