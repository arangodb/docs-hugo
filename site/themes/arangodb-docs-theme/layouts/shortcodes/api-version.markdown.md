{{- /* Markdown copy: the API version of the following pane in bold */ -}}
{{- $versions := .Page.Store.Get "llmsApiVersions" | default slice -}}
{{- $i := int (.Page.Store.Get "llmsApiVersionIndex") -}}
{{- .Page.Store.Set "llmsApiVersionIndex" (add $i 1) -}}
{{- if lt $i (len $versions) }}{{ printf "**API %s**" (index $versions $i) }}{{ end -}}
