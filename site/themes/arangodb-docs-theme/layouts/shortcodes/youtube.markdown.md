{{- /* Markdown copy of Hugo's built-in youtube shortcode: a link to the video */ -}}
{{- printf "[YouTube video](https://www.youtube.com/watch?v=%s)" (.Get "id" | default (.Get 0)) -}}
