{{- /* Markdown copy: a link to the video file */ -}}
{{- with resources.GetMatch (.Get "src") }}{{ printf "[Video](%s)" .Permalink }}{{ end -}}
