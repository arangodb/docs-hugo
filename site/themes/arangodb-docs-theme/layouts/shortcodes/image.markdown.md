{{- /* Markdown copy: a Markdown image, without the CSS classes and styles */ -}}
{{- $src := .Get "src" -}}
{{- with .Page.File }}{{ with resources.Get (path.Join .Dir $src) }}{{ $src = .Permalink }}{{ end }}{{ end -}}
{{- printf "![%s](%s)" (.Get "alt") $src -}}
