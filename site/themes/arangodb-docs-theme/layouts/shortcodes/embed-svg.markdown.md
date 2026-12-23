{{- /* Markdown copy: the SVG as an image, with the caption as the alt text */ -}}
{{- $name := .Get 0 -}}
{{- $url := "" -}}
{{- with resources.Get (printf "images/%s.svg" $name) }}{{ $url = .Permalink }}{{ end -}}
{{- printf "![%s](%s)" (.Get 1 | default $name) $url -}}
