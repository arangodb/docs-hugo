{{- /* Markdown copy: the name of the icon instead of the SVG */ -}}
{{- printf "icon: %s" (path.Base (.Get 0) | strings.TrimPrefix "fa-") -}}
