{{- /* Markdown copy: the summary in bold, followed by the content */ -}}
{{- partial "llms/block.txt" (dict "text" (printf "**%s**\n\n%s" (.Get "summary") (strings.TrimSpace .InnerDeindent)) "sc" .) -}}
