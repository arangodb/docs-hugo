{{- /* Markdown copy: the HTTP method and the URL as code */ -}}
{{- printf "`%s`" (trim (printf "%s %s" (.Get 0) (.Get 1)) " ") -}}
