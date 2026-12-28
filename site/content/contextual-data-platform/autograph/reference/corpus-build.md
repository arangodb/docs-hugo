---
title: AutoGraph Corpus Build Reference
menuTitle: Corpus Build
description: >-
  Build the corpus graph from the documents of your categories, and monitor
  the build
weight: 10
---
{{< tag "Agentic AI Suite" >}}

`POST /v1/corpus/builds` reads the documents of one or more categories,
creates an embedding for each one, and groups them into clusters in the corpus
graph. `GET /v1/corpus/builds/{corpus_build_id}` reports the progress and the
result of a build. Once a build has completed, assign strategies to the
clusters with the [RAG Strategizer](rag-strategizer.md). For how categories,
the corpus graph, and the knowledge graph fit together, see the
[Design Guide](../design-guide.md).

The endpoints are relative to the path of the project's AutoGraph service,
`https://<EXTERNAL_ENDPOINT>:8529/autograph/{service_id_postfix}`.
`service_id_postfix` is the end of the service ID, such as `vyk1t` for
`arangodb-autograph-vyk1t`. The `serviceUrl` in the project metadata of
[`GET /_platform/acp/v1/project_by_name/{database}/{project}`](../../control-plane-acp/api.md#get-project-details)
ends with it, for example `.../autograph/vyk1t/`.

| Endpoint | Operation | Purpose | Call |
|----------|-----------|---------|------|
| [`POST /v1/corpus/builds`](#start-a-corpus-build) | Build | Build the corpus graph from File Manager categories | Asynchronous |
| [`GET /v1/corpus/builds/{corpus_build_id}`](#monitor-a-corpus-build) | Monitor | Read the progress and the result of a build | Synchronous |

## Start a corpus build

{{< endpoint "POST" "https://<EXTERNAL_ENDPOINT>:8529/autograph/{service_id_postfix}/v1/corpus/builds" >}}

{{< rbac-endpoint "autograph" "POST /v1/corpus/builds" >}}

Starts a corpus build from File Manager categories, or from files that you
have imported directly. The call is asynchronous. It returns `202` with a
`corpus_build_id` and runs the build in the background.

Select the documents by `categories`, so that the service resolves the files of
each category from the File Manager itself. On a first build, send only new
categories and leave `incremental` at its default of `false`. To append
documents to a category that has already been built, set `incremental: true`.
Only one build can run at a time. A second one is rejected with `409`.

### Request

By category:

```json
{
  "embedding_strategy": "first_chunk",
  "categories": ["legal", "finance"],
  "strategy": {
    "top_k": 7,
    "cluster_threshold": 2
  },
  "incremental": false
}
```

By File Manager IDs, which is deprecated:

```json
{
  "embedding_strategy": "first_chunk",
  "file_ids": ["file_id_1", "file_id_2", "file_id_3"],
  "strategy": {
    "top_k": 7,
    "cluster_threshold": 2
  }
}
```

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `embedding_strategy` | string | No | How the text for the embedding is chosen. `first_chunk` is the only supported value and the default, so you can omit it. |
| `categories` | string[] | No | The preferred selector. Bare category labels below the current project, such as `["legal", "finance"]`. The service resolves the files on the server through the File Manager. |
| `modules` | string[] | No | Deprecated alias for `categories`. Only used when `categories` is empty. Send `categories` instead. |
| `file_ids` | string[] | No | Deprecated. Explicit File Manager IDs of RAG inputs. Send `categories` instead. |
| `strategy` | object | No | Settings for similarity and clustering. Omit it to use the service defaults. |
| `strategy.top_k` | integer | No | How many similar neighbors each document gets, which drives the number of similarity edges. The default is `7`. Values from `5` to `10` are typical. A higher value makes the graph denser and costs more work and API calls. |
| `strategy.cluster_threshold` | integer | No | How deep the clustering goes. `1` groups documents flat, which is simpler and faster and suits very small document sets. `2` builds a hierarchy with a richer structure. The default is `2`, which suits most corpora. |
| `strategy.custom_params` | map | No | Extra string keys and values that the service interprets, such as a graph name. Omit it unless your operator documents a key, such as `graph_name`. |
| `incremental` | boolean | No | The build mode. `false`, the default, deletes the corpus data and the strategies of the processed categories, including edited entity types, and rebuilds the corpus data. It is rejected if any processed category has data in the knowledge graph. Use it for a first build or when you only add new categories. `true` appends to the processed categories. On a File Manager category build, it also removes documents that are no longer in the current File Manager listing, from the corpus graph and from the knowledge graph. Use it to append to, and sync removals from, categories that already exist. |

Send at most one of the selectors `categories`, `modules`, and `file_ids`. A
request with more than one is rejected with `400`. A request with none uses the
files that the deprecated
[`POST /v1/import-multiple`](importing-files.md) staged at the project root.
That path is deprecated as well, and every imported basename then also has to
exist as a RAG input in the File Manager for the same database.

{{< info >}}
Category labels are the bare labels, such as `legal`, exactly as
[`GET /v1/projects/{project}/overview`](project-operations.md#get-the-project-overview)
reports them in `categories[].name`. You never have to construct the internal
`{project}_legal` form yourself. An already encoded value is still accepted as a
legacy alias.
{{< /info >}}

There is no `citable_url` request field. For File Manager builds, set
`custom_metadata.citable_url` on the RAG input when you upload it. AutoGraph
reads it while it fetches the file and stores it on the source document. The URL
has to be an `http` or `https` URL without whitespace or unbalanced
parentheses. If the key is missing, empty, or invalid, the build still
succeeds, `citable_url` is stored as an empty string, and the citation numbers
stay unlinked. The API does not report the rejection, so check the build logs if
links are missing.

### Response

```json
{
  "corpus_build_id": "cb_1796292000_05a5a3d3",
  "graph_name": "myproject_CorpusGraph",
  "operationId": "cb_1796292000_05a5a3d3"
}
```

| Field | Meaning |
|-------|---------|
| `corpus_build_id` | The ID of the build. Poll [`GET /v1/corpus/builds/{corpus_build_id}`](#monitor-a-corpus-build) with it. |
| `graph_name` | The named graph this build writes to. You do not have to poll for it. |
| `operationId` | The same value as `corpus_build_id`. Use it to read the build in the [operations list](job-progress.md). |

{{< info >}}
**This endpoint returns `202`, not `200`.** Accept any `2xx` as accepted. The
response body is the same.
{{< /info >}}

{{< warning >}}
**A category that has data in the knowledge graph cannot be rebuilt in place.** A
request with `incremental: false` that lists such a category is rejected with
`REBUILD_NOT_ALLOWED` before anything is deleted. This also applies if only some
of the listed categories have data in the knowledge graph.

**Before the knowledge graph build, the request is accepted and deletes data.**
It deletes the corpus data and the strategies of the listed categories,
including any entity types you edited, and then rebuilds only the corpus data.
Run the [RAG Strategizer](rag-strategizer.md) again afterwards and repeat your
edits.

With `categories`, the rejection is synchronous and comes back as `409`. With
the deprecated `file_ids` and import-multiple paths, the request can be
accepted with `202` first, and the build then fails with
`error_code: REBUILD_NOT_ALLOWED`.

Send only new categories with `incremental: false`, use `incremental: true` to
append, change individual documents with an
[incremental graph update](../incremental-graph-updates/_index.md), or remove the
category with
[`DELETE /v1/projects/{project}/categories/{category}`](project-operations.md#delete-a-category)
and build it again.
{{< /warning >}}

{{< warning >}}
**The model configuration is checked first.** If the chat or embedding
configuration that the service resolved at startup is invalid, or if a pod is
still reloading the persisted settings, this endpoint returns `400` right away
instead of queueing a build that would fail while embedding. The same check
applies to [`POST /v1/rag-strategizer/analyze`](rag-strategizer.md) and
[`POST /v1/orchestrate`](orchestration.md#build-the-knowledge-graph). Clear it with
[`PUT /v1/projects/{project}/model-config/credentials`](project-operations.md#update-the-model-configuration-credentials).
{{< /warning >}}

### Selector validation

The service looks the selector up in the File Manager while it handles the
request, and rejects the build with `400` if there is nothing to build:

- A `categories` label that holds no files, on a full build with
  `incremental: false`.
- `file_ids` that the File Manager cannot resolve, because they are unknown or
  malformed, or because they belong to another database.

The response names what was missing. No build is created in these cases, so
there is no `corpus_build_id` to poll. Check the status code before you read the
ID from the response body.

Two cases are not rejected on purpose:

- An incremental build with `incremental: true` still accepts a category whose
  files are all gone, because reconciling such removals is part of what an
  incremental build is for. See [Incremental builds](#incremental-builds).
- If the File Manager cannot be reached at all, the service cannot decide and
  accepts the build as before. An outage is reported on the build, never as a
  bad request.

A file that is deleted after the check still fails the build later. The check
makes the common mistake visible right away, but it does not remove the later
failure.

| Status Code | Meaning |
|-------------|---------|
| `202` | The build has been accepted and runs in the background. |
| `400` | More than one selector, an empty category label, a category scope deeper than the File Manager limit, a selector the File Manager has nothing for, or an invalid model configuration. |
| `401` | Authentication failed. |
| `409` | Another build is running, a document removal is running, a project deletion has started, or `REBUILD_NOT_ALLOWED` on a `categories` request with `incremental: false`. |
| `500` | Server error. |

When the `409` is caused by a running corpus build, the response has
`errorCode: PROJECT_WRITE_LOCKED`, and `errorDetails.holder` identifies the
running build. See
[Refused starts](error-handling.md#refused-starts).

### HTTP example

```bash
curl -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "embedding_strategy": "first_chunk",
    "categories": ["legal", "finance"],
    "strategy": { "top_k": 10, "cluster_threshold": 2 }
  }' \
  https://<EXTERNAL_ENDPOINT>:8529/autograph/{service_id_postfix}/v1/corpus/builds
```

## Monitor a corpus build

{{< endpoint "GET" "https://<EXTERNAL_ENDPOINT>:8529/autograph/{service_id_postfix}/v1/corpus/builds/{corpus_build_id}" >}}

{{< rbac-endpoint "autograph" "GET /v1/corpus/builds/{corpus_build_id}" >}}

Returns the progress and the result of a corpus build. The call is
synchronous.

Start polling as soon as `POST /v1/corpus/builds` has returned the
`corpus_build_id`, and stop when `status` is `completed` or `failed`. Poll every
5 to 30 seconds for short builds, and every 30 to 60 seconds for very large
corpora to avoid load. For the steps, counts, and skipped files of a build, read
it in the [operations list](job-progress.md) instead, which you can read every
5 seconds, see [Corpus build progress](#corpus-build-progress).

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `corpus_build_id` | string | Yes | Path parameter. The ID that starting the build returned, such as `cb_...`. Use it exactly as returned. |

### Response

```json
{
  "corpus_build_id": "cb_1796292000_05a5a3d3",
  "status": "running",
  "message": "Creating similarity edges...",
  "progress": 55,
  "error": "",
  "error_code": null,
  "started_at": 1705344000.0,
  "completed_at": 0.0,
  "graph_name": "myproject_CorpusGraph",
  "document_count": 0,
  "cluster_count": 0,
  "documents_added": 0,
  "documents_removed": 0,
  "documents_unchanged": 0,
  "files_written": 0,
  "documents_created": 0,
  "documents_deduplicated": 0,
  "dedup_groups": []
}
```

| Field | Meaning |
|-------|---------|
| `corpus_build_id` | The ID of the build. |
| `status` | `pending`, then `running`, then `completed` or `failed`. Only run the RAG Strategizer once it is `completed`. |
| `message` | The current stage in plain text, such as similarity or clustering. |
| `progress` | A value from `0` to `100`. Show it together with `message`. |
| `error` | Set when the build has `failed`. Quote it in support tickets. |
| `error_code` | A failure code for programs, or `null`. Set when the build has `failed`, and also on a `completed` build in which some files failed. See [Build error codes](#build-error-codes). |
| `started_at` | The start time, in Unix epoch seconds as a floating-point number. |
| `completed_at` | The end time, or `0` while the build is running. |
| `graph_name` | The named graph of this build, available from `pending` onward. The same value as in the response that started the build. |
| `document_count` | The size of the whole `{project}_sources` collection once the build is `completed`, otherwise `0`. On a project with several categories, this includes the sources of every other category, so it is a project total, not what this build added. |
| `cluster_count` | The number of domain clusters once the build is `completed`, otherwise `0`. |
| `documents_added` | On a `completed` incremental File Manager build, the files that were in the File Manager but not yet in the corpus. Otherwise `0`. |
| `documents_removed` | On a `completed` incremental File Manager build, the corpus documents that were removed because they were no longer in the File Manager listing. Otherwise `0`. |
| `documents_unchanged` | On a `completed` incremental File Manager build, the corpus documents that are still in the File Manager. Otherwise `0`. |
| `files_written` | On a `completed` build, the input files that this build wrote successfully. It counts the File Manager entries the build was given, not your uploads, so a file that a re-upload under the same name replaced was never part of it. Set on every build, not only on incremental ones. |
| `documents_created` | On a `completed` build, the number of distinct documents that these files produced. It equals `files_written` minus `documents_deduplicated`. |
| `documents_deduplicated` | On a `completed` build, the input files that were absorbed into a document that another file already owned. A value above `0` means that the build produced fewer documents than it was given files, see [Document identity and deduplication](#document-identity-and-deduplication). |
| `dedup_groups` | One entry per collapsed document, naming every source file that mapped onto it. Empty when `documents_deduplicated` is `0`. |

Every `dedup_groups` entry has the following fields:

| Field | Meaning |
|-------|---------|
| `document_key` | The `_key` of the remaining document in `{project}_sources`. |
| `document_id` | The `_id` of the remaining document. |
| `module` | The category the document belongs to. |
| `filename` | The file name the document is keyed by. |
| `source_filenames` | Every input file that mapped onto this document, in input order. The document holds the content of the last one. |
| `source_file_ids` | The File Manager IDs of these files, in the same order. Use them to tell files with the same name apart. |
| `collapsed_onto_existing` | `true` if the collapse also overwrote a document from an earlier build, instead of only colliding within this build. |

{{< info >}}
**A `documents_deduplicated` of `0` does not prove that nothing was lost.**
If a re-upload under the same name replaced a file within one category, the
File Manager replaces it before the build even runs, so it cannot show up in
these counts.
{{< /info >}}

{{< warning >}}
**A `completed` build with an `error_code` only partly succeeded.** Read
`error_code` even when `status` is `completed`.
{{< /warning >}}

### Build error codes

| Code | Status | Meaning | What to do |
|------|--------|---------|------------|
| `UNKNOWN_ERROR` | `failed` | The service could not classify the failure. This is the fallback for any error it does not recognize. | Read `error` and `message` and quote them in a support ticket. |
| `FILE_PARSER_PARTIAL_FAILURE` | `completed` | Some files were skipped, or a category could not be analyzed. See [Document parsing](#document-parsing). | `message` names up to five skipped files. The [operations list](job-progress.md#files) reports every skipped file with its error code, and the categories that could not be analyzed. Fix those files or upload them again, then build their category again with `incremental: true`. |
| `FILE_PARSER_NO_SUCCESS` | `failed` | No file could be read, so there was nothing to embed. | `message` names the files and the reasons, at most five files per reason. The [operations list](job-progress.md#files) reports every file. Check that the documents contain text that can be extracted and are not corrupt or password-protected. |
| `FILE_PARSER_TIMEOUT` | `failed` | The File Parser did not finish within 8 hours by default, counted from when the files were sent to it or from the last resume after a restart. The batch was not cancelled and may still complete on the parser side. | Retry the build. The build can also continue on its own after the next restart of the AutoGraph service. If it happens again, the corpus is probably too slow to parse, for example because it is mostly scanned material. |
| `SERVICE_RESTARTED` | `failed` | The AutoGraph service restarted and the build could not be resumed. See [After a service restart](#after-a-service-restart). | Start the build again. |
| `FPS_RECOVERY_FAILED` | `failed` | After a restart, the work that the File Parser had already done could not be used. | Start the build again. |
| `FPS_RECOVERY_INTERRUPTED` | `failed` | After a restart, picking the build up again was interrupted. | Start the build again. The build can also resume on its own after the next restart. |
| `REBUILD_NOT_ALLOWED` | `failed` | `incremental: false` for a category that has data in the knowledge graph, on a path where the categories are only resolved after the request was accepted. | Use `incremental: true`, send only new categories, or delete the category and build it again. With `categories`, starting the build returns `409` instead. |
| `LLM_RATE_LIMITED` | `failed` | The embedding or chat provider throttled the service. | Retry later, or lower the embedding concurrency. |
| `LLM_QUOTA_EXCEEDED` | `failed` | The provider quota for the key is used up. | Top up the quota or rotate the key on the secret profile. |
| `LLM_AUTHENTICATION_FAILED` | `failed` | The provider rejected the API key. | Fix it with [`PUT .../model-config/credentials`](project-operations.md#update-the-model-configuration-credentials). |
| `LLM_API_KEY_MISSING` | `failed` | No chat or embedding key is configured on the service. | Fix it with [`PUT .../model-config/credentials`](project-operations.md#update-the-model-configuration-credentials). |
| `LLM_PERMISSION_DENIED` | `failed` | The API key is valid but has no access to the model. | Fix it with [`PUT .../model-config/credentials`](project-operations.md#update-the-model-configuration-credentials). |

When the working space of the build stays full, the files whose text no longer
fits are skipped like any other file, and the build completes with
`FILE_PARSER_PARTIAL_FAILURE`. The
[operations list](job-progress.md#skipped-files) reports these files with
`STORAGE_FILE_TOO_LARGE`.

{{< info >}}
**This list is not complete.** Any failure the service cannot classify is
reported as `UNKNOWN_ERROR`. If you branch on `error_code`, add a default
branch that shows `message` as it is.
{{< /info >}}

When the build is not in the memory of the service, for example after a
restart, this endpoint reads the saved record of the build. The fields stay the
same, but `document_count`, `cluster_count`, and the other counters are `0`,
and `dedup_groups` is empty.

| Status Code | Meaning |
|-------------|---------|
| `200` | The status has been returned. |
| `401` | Authentication failed. |
| `404` | Unknown `corpus_build_id`, a build that has no saved record and is no longer in memory, such as a build from an earlier version, or a saved record that cannot be read, for example while AutoGraph is not yet connected to its job records. |
| `500` | Server error. |

### HTTP example

```bash
curl -X GET \
  -H "Authorization: Bearer <token>" \
  https://<EXTERNAL_ENDPOINT>:8529/autograph/{service_id_postfix}/v1/corpus/builds/cb_1796292000_05a5a3d3
```

## Document parsing

For File Manager builds, with `categories`, `modules`, or `file_ids`, the
service extracts the text through the File Parser instead of parsing it
in-process. It uses the preview scope, which is the first 4,800 characters
without images. Files uploaded through the deprecated
[`POST /v1/import-multiple`](importing-files.md) are still parsed in-process.

Plain text files (`.txt` and `.md`) are parsed directly. Every other file is
sent to the File Parser service, which converts a sample to Markdown before
AutoGraph embeds and clusters it. PDF files, including scanned documents read
with OCR, and the Office formats `.doc`, `.docx`, `.ppt`, and `.pptx` are
officially supported. See
[Supported file formats](_index.md#supported-file-formats) for details.

If the AutoGraph service restarts during a build, see
[After a service restart](#after-a-service-restart).

A file that cannot be read is skipped, and the build goes on with the other
files. This includes files with no text to extract, such as a scanned image
without text that OCR can read. Files can also be skipped after they were read:
files whose text no longer fits into the working space of the build (256 MiB by
default) while the space stays full, a download that fails after 3 tries, a file
with no text to embed, or a document that cannot be saved.

- If some files are skipped, the build completes, and
  [`GET /v1/corpus/builds/{id}`](#monitor-a-corpus-build) reports
  `error_code: FILE_PARSER_PARTIAL_FAILURE`.
- If no file can be read, the build fails with
  `error_code: FILE_PARSER_NO_SUCCESS`, and `message` names the files and the
  reasons. For each reason, it names at most five files, followed by
  `... and N more file(s)`.

`message` names at most five skipped files and counts the rest:

```text
Build completed. 2 of 120 file(s) could not be read and were skipped: scan-01.pdf, scan-07.pdf
```

With more than five files, the list ends with `, ... (N more)`. If any file was
skipped after it was read, the message says `could not be processed` instead of
`could not be read`, for all the files it names. The
[operations list](job-progress.md#files) reports every skipped file with its
category and an error code.

Scanned and image-heavy documents are much slower to parse than digital text,
and the quality of the extraction depends on how legible the scan is. The File
Parser ships on its own release schedule, so see its documentation for the
current behavior per format.

By default, the first 1200 tokens of each document, about 4,800 characters,
are used for the embedding. Your operator can tune the embedding budget with
`CHUNK_SIZE` and `CHARACTERS_PER_TOKENS`, but the 4,800-character extraction
limit of the File Parser is fixed and does not change with it.

## Corpus build progress

The [operations list](job-progress.md) reports a corpus build step by step,
with `type: "corpus_build"` and the `corpus_build_id` as `operationId`.

| Step | What happens | `progress` |
|------|--------------|------------|
| `READ_FILES` | Sends the files to the File Parser and waits for it. `skipped` for a build without a File Parser stage, such as an incremental build of an emptied category. | `files`: `total` is the files sent. When the step ends, files that were read but have no text are counted as `failed` instead of `completed`. |
| `PREPARE_DATABASE` | Creates the collections that are missing. | None |
| `EMBED_DOCUMENTS` | Category by category, in alphabetical order: embeds each document and saves it. | `documents` of the current category, only while the step runs. The step also has `category`, `categoryIndex` (from `1`), and `categoryTotal`. |
| `BUILD_SEARCH_INDEX` | Builds the vector index and the search view. | None |
| `ANALYSE_CATEGORIES` | Groups the documents of each category into topics. | `categories` that have at least one document. A category that cannot be analyzed counts as `failed` and is listed in `failedCategories` of this step, with `category`, `errorCode`, and `message`. |
| `FINALIZE` | Links the categories to their topics and creates the graph. | None |

A build with skipped files, or with a category that could not be analyzed, ends
`partially_succeeded` on the operations list.

`progress.percent` is the share of the expected time of the build that has
passed. It is at most `99` while the build runs.

The operations list marks a build as waiting for the File Parser when at least
one file has been read, files remain, and no file has finished for 60 seconds.
The status stays `running`, the percent does not change, and the operation adds
`waitingFor: "file_parser"`, `waitingSince`, and `filesQueued`. The three fields
are removed when the next file finishes.

A corpus build cannot be cancelled.

### After a service restart

A build that had sent its files to the File Parser is resumed about 2 to
2.5 minutes after the restart. On the operations list, it is `recovering`, then
`running` again with a `resumed_after_restart` note. Nothing is sent to the File
Parser twice: the file reading step is not repeated, and the skipped files are
kept. The later steps start again, and the percent does not go down.

A build that had not sent its files to the File Parser yet ends `failed` with
`SERVICE_RESTARTED`. Start it again.

## Document identity and deduplication

A corpus document is identified by its category and its file name, and by
nothing else. The document key is a hash of exactly these two values, and the
writes use the `update` overwrite mode of ArangoDB. This has the following
consequences:

- Two input files with the same file name in the same category produce a single
  document. The one written last provides the content, and the other one is
  absorbed. This is what makes importing again safe instead of duplicating
  documents, and it is reported in `documents_deduplicated` and `dedup_groups`.
- The deduplication goes by name, never by content. No content is hashed, no
  embedding similarity is compared, and no similarity threshold is involved.
  Two documents with identical extracted text, such as a shared cover page,
  stay two documents as long as their file names differ.
- The category scopes the name. A `cover.pdf` in `legal` and a `cover.pdf` in
  `finance` are two separate documents.
- File names are made unique on the way in. If a build resolves several File
  Manager files with the same base name, they are renamed to `report.pdf`,
  `report_1.pdf`, and so on, before any of the above applies. The counter is
  shared by the entire build, so files in different categories are renamed as
  well.
- A re-upload under an existing name never reaches this rule. The File Manager
  keys a RAG input by database, project, category, and name, so uploading the
  same name into the same category replaces the earlier file with a new version
  instead of adding a second entry. Only the latest version of a file is built,
  and the earlier one is lost before AutoGraph sees anything.

### When a collapse actually happens

Because names are unique within a category and are made unique across
categories, few sequences lead to a collapse. The known one is a file name that
collides with the output of the renaming:

| Upload | Category | Stored as | Result |
|--------|----------|-----------|--------|
| `a.md` | `archive` | `a.md` | |
| `a.md` | `legal` | `a_1.md` | Renamed, because `a.md` already occurred in `archive` |
| `a_1.md` | `legal` | `a_1.md` | Collides with the row above, with the same category and the same name |

Three File Manager entries become two documents, with
`documents_deduplicated: 1`. The renaming does not reserve the name it
generates, so a file that is really called `a_1.md` is not renamed to avoid it.
Watch out for this if you use `_1` and `_2` suffixes in your file names and also
reuse those base names across categories.

### Which files a document came from

Every document records its own mapping, so you do not have to reconstruct the
key hash. The documents in the `{project}_sources` collection have the following
fields:

| Field | Meaning |
|-------|---------|
| `source_filenames` | Every input file that mapped onto this document, in input order. |
| `source_file_ids` | The File Manager IDs of the same files, in the same order. |

Both are on every document, with a single entry in the normal case where
nothing collapsed, so you never have to handle their absence. Documents that
were written before these fields existed have neither. Import them again to
add them.

If `documents_deduplicated` is not what you expected:

1. Read `dedup_groups`. It names the exact files and their File Manager IDs.
2. If the collapse was not intended, upload the absorbed file under a file name
   that is distinct and not of the form `name_1` or `name_2` for a base name
   that is used elsewhere in the build. Then add it with
   [`POST /v1/graph/insert`](../incremental-graph-updates/api-reference.md#add-documents).
   Uploading it under the same name in the same category does not help, because
   the File Manager replaces the earlier version instead of creating a second
   entry.
3. To replace the content of a document on purpose, use
   [`POST /v1/graph/update`](../incremental-graph-updates/api-reference.md#replace-documents)
   instead of importing again under the same name.

If 5% or more of a batch collapses, the completion `message` of the build says
so as well, so you can see a high deduplication ratio without reading the
counts.

## Incremental builds

An incremental build appends documents to categories that already exist,
without rebuilding the rest of the corpus. For how to structure categories, see
the [Design Guide](../design-guide.md#designing-categories).

Use an incremental build to:

- Add documents to a category that has already been built.
- Sync removals. On a File Manager category build, `incremental: true` also
  removes documents that are no longer in the File Manager listing, from the
  corpus graph and from the knowledge graph.
- Reduce the build time for large corpora.

Do not use one:

- For a first build, or when you add a category that is new to the corpus.
  Leave `incremental` at its default of `false`.
- To change individual documents in a graph that is already built. Use an
  [incremental graph update](../incremental-graph-updates/_index.md) instead.

{{< warning >}}
**An incremental build can remove knowledge graph data.** If a file of the
category is no longer in the File Manager, a File Manager category build with
`incremental: true` removes it from the knowledge graph as well as from the
corpus graph. Before you start the build, check that the File Manager still has
every file you want to keep.

To remove a whole category, use
[`DELETE /v1/projects/{project}/categories/{category}`](project-operations.md#delete-a-category).
{{< /warning >}}

### Add the new files to the knowledge graph

An incremental build adds new files to the corpus graph only. Queries do not find
them until you also add them to the knowledge graph:

1. If the build created new clusters, run the
   [RAG Strategizer](rag-strategizer.md) for the category, so that the new
   clusters get a strategy. This also replaces the existing profiles of the
   category, see [Start the RAG Strategizer](rag-strategizer.md#start-the-rag-strategizer).
   If you edited entity types, repeat your edits before the next step.
2. Call [`POST /v1/orchestrate`](orchestration.md#build-the-knowledge-graph)
   with the File Manager IDs of the added files in `file_ids`.

Do not leave out `file_ids`. A knowledge graph build without it skips partitions
that are already built, so files that joined an existing cluster are left out.
