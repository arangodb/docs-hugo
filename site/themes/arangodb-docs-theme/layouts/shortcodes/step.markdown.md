{{- /* Markdown copy: "Step <n>: <title>" in bold, followed by the content */ -}}
{{- $n := 1 -}}
{{- with .Parent -}}
  {{- $n = add (int (.Store.Get "llmsStep")) 1 -}}
  {{- .Store.Set "llmsStep" $n -}}
{{- end -}}
{{- $title := trim (or (.Get "title") (.Get 0) | default "") " " -}}
{{- $heading := printf "**Step %d**" $n -}}
{{- with $title }}{{ $heading = printf "**Step %d: %s**" $n . }}{{ end -}}
{{- partial "llms/block.txt" (dict "text" (printf "%s\n\n%s" $heading (strings.TrimSpace .InnerDeindent)) "sc" .) -}}
