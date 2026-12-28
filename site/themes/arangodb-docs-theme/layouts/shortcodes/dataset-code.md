{{- /* Shows the code to create or remove a dataset of AQL examples. arangoproxy runs
       the same code from site/data/datasets.yaml. Use it with {{% %}} */ -}}
{{ $name := .Get "name" -}}
{{ $action := .Get "action" -}}
{{ if not (in (slice "create" "remove") $action) -}}
{{ errorf "dataset-code: action must be \"create\" or \"remove\", not %q: %s" $action .Position -}}
{{ end -}}
{{ $code := index hugo.Data.datasets $name $action -}}
{{ if not $code -}}
{{ errorf "dataset-code: dataset %q has no %q code in site/data/datasets.yaml: %s" $name $action .Position -}}
{{ end -}}
```js
{{ strings.TrimSpace $code }}
```
