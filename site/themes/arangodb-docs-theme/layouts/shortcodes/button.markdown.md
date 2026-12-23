{{- /* Markdown copy: a link */ -}}
{{- printf "[%s](%s)" (strings.TrimSpace .Inner) (.Get "link") -}}
