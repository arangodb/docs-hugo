{{- /* Markdown copy: the API version panes one after another, each starting
       with the API version in bold (see api-version.markdown.md). Uses its own
       Store keys, so it doesn't interfere with the HTML rendering. */ -}}
{{- .Page.Store.Set "llmsApiVersions" .Params -}}
{{- .Page.Store.Set "llmsApiVersionIndex" 0 -}}
