{{- /* Markdown copy: a link to the playlist */ -}}
{{- printf "[YouTube playlist](https://www.youtube.com/playlist?list=%s)" (.Get "id" | default (.Get 0)) -}}
