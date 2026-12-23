{{- /* Markdown copy: the content of the RBAC box below a bold title, see
       rbac-endpoint.html */ -}}
{{- $text := partial "rbac/box-text.html" (partial "rbac/endpoint.html" (dict "id" (.Get 0) "key" (.Get 1) "page" .Page)) -}}
{{- partial "llms/block.txt" (dict "text" (printf "**Role-based access control (RBAC)**\n\n%s" $text) "sc" .) -}}
