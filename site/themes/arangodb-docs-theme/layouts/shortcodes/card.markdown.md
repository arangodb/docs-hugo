{{- /* Markdown copy: a list item with a link to the Markdown copy of the page
       and the card text */ -}}
{{- $link := .Get "link" -}}
{{- $page := "" -}}
{{- if hasPrefix $link "/" }}{{ $page = site.GetPage $link }}{{ else }}{{ $page = .Page.GetPage $link }}{{ end -}}
{{- $url := $link -}}
{{- with $page }}{{ $url = partial "llms/md-url.txt" . }}{{ end -}}
{{- /* The text can be rendered already if the card is nested with {{% %}} */ -}}
{{- $text := replaceRE `\s+` " " (.Inner | plainify | htmlUnescape | strings.TrimSpace) -}}
{{- printf "- [%s](%s)%s" (.Get "title") $url (cond (ne $text "") (printf ": %s" $text) "") -}}
