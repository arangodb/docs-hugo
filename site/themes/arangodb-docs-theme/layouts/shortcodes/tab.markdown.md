{{- /* Markdown copy: the name of the tab in bold, followed by its content */ -}}
{{- partial "llms/block.txt" (dict "text" (printf "**%s**\n\n%s" (trim (.Get 0) " ") (strings.TrimSpace .InnerDeindent)) "sc" .) -}}
