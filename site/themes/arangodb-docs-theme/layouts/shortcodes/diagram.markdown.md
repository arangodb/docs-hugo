{{- /* Markdown copy: the image, followed by the caption */ -}}
{{- $src := .Get "src" -}}
{{- with resources.Get (strings.TrimPrefix "/" $src) }}{{ $src = .Permalink }}{{ end -}}
{{- $out := printf "![%s](%s)" (.Get "alt") $src -}}
{{- with .Get "caption" }}{{ $out = printf "%s\n\n%s" $out . }}{{ end -}}
{{- partial "llms/block.txt" (dict "text" $out "sc" .) -}}
