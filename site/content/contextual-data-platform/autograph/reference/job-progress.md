---
title: AutoGraph Job Progress
menuTitle: Job Progress
description: >-
  Track the progress of corpus builds, strategy generation, and knowledge graph
  builds step by step, with one list for all three jobs
weight: 19
---
{{< tag "Agentic AI Suite" >}}

AutoGraph has three long-running jobs: [corpus builds](corpus-build.md),
[strategy generation](rag-strategizer.md) (RAG Strategizer), and
[knowledge graph builds](orchestration.md) (orchestration). Each time you start one of them,
AutoGraph records the run, and keeps the record up to date until the run ends.
This record is called an operation. You read the operations of a project with
one call, whichever job they belong to.

Operations are saved, not only kept in memory, so they are still there after the
AutoGraph service restarts.

Each job also has its own status endpoint. The operations list covers all three
jobs with the same fields, see
[Job status endpoints versus operations list](#job-status-endpoints-versus-operations-list).

## What an operation consists of

An operation exists from the moment AutoGraph accepts the start call, and it
changes as the job runs, until the job ends. An operation has these parts:

- **A status** for the whole run, such as `running`, `succeeded`, or `failed`,
  with a sentence in `statusText` that you can show as it is. See
  [Statuses](#statuses).
- **A fixed list of steps**, the same for every run of the same job. Each step
  has its own status, and a step that counts something, such as files,
  documents, or topics, has a `progress` object. The operation names the
  current step in `step` and `stepIndex`. See [Steps](#steps).
- **A percent** for the whole run in `progress.percent`. Each job computes it
  in its own way, described on the page of the job.
- **Times** that tell you whether the job is still alive: `lastProgressAt`
  changes when a count or step changes, and `lastHeartbeatAt` every 40 seconds.
  See [Slow jobs versus unresponsive jobs](#slow-jobs-versus-unresponsive-jobs).
- **Notes** about events of the run, such as a restart or a cancellation
  request. See [Notes](#notes).
- **An error** with a code, a message, and the step, when the run fails. See
  [After a job ends](#after-a-job-ends).

When you read one operation with `operationId`, the reply also has the details
of the run:

- **Skipped files** of a corpus build or knowledge graph build. See
  [Files](#files).
- **Parts** of a knowledge graph build. Each part is one partition of the
  knowledge graph, with its own status, phase, and attempts. See
  [Parts](orchestration.md#parts).

```mermaid
flowchart TB
    OP["`**Operation**
      one run of a job:
      its status and overall progress`"]

    subgraph STEPS ["`**Steps**, the same for every run of the job`"]
        direction LR
        S1["`Step 1
          done`"] --> S2["`**Step 2**
          running now
          31 of 58 done`"] --> S3["`Step 3
          not started`"]
    end

    ALIVE["`**Times**
      is the job still alive?`"]
    NOTES["`**Notes**
      what happened during the run`"]
    ERROR["`**Error**
      why the run failed`"]

    subgraph DETAILS ["`Details of one run`"]
        FILES["`**Skipped files**`"]
        PARTS["`**Parts**
          of a knowledge graph build`"]
    end

    OP --> STEPS
    OP --> ALIVE
    OP --> NOTES
    OP --> ERROR
    OP --> DETAILS
```

## Start a job

Start a job with its start call. The reply has `operationId`, the same value as
the ID of the job, which you use to read the operation in the
[operations list](#list-operations).

| Start call | ID of the job | `type` of the operation |
|------------|---------------|-------------------------|
| [`POST /v1/corpus/builds`](corpus-build.md#start-a-corpus-build) | `corpusBuildId` | `corpus_build` |
| [`POST /v1/rag-strategizer/analyze`](rag-strategizer.md#start-the-rag-strategizer) | `strategizeJobId` | `strategize` |
| [`POST /v1/orchestrate`](orchestration.md#build-the-knowledge-graph) | `orchestrationId` | `orchestrate` |

A start call is refused with `409` while a job that it conflicts with is still
running, for example a second corpus build. When the running job is one of the
three jobs, the response has `errorCode: PROJECT_WRITE_LOCKED`, and
`errorDetails.holder.operationId` usually names the running operation. Read that
operation with `operationId` until it is final, then send the start call again.
A `409` caused by a graph update, a document delete, or a project deletion has
neither. See [Refused starts](error-handling.md#refused-starts).

## List operations

{{< endpoint "GET" "https://<EXTERNAL_ENDPOINT>:8529/autograph/{service_id_postfix}/v1/projects/{project}/operations" >}}

{{< rbac-endpoint "autograph" "GET /v1/projects/{project}/operations" >}}

Return the operations of the project, or one operation with its details.

### Parameters

| Parameter | Location | Type | Required | Description |
|-----------|----------|------|----------|-------------|
| `project` | URL path | string | Yes | The project that the service runs against. Any other value returns `404`. |
| `limit` | query | integer | No | How many operations to return, `1` to `100`. Default: `20`. |
| `active` | query | boolean | No | `true` returns only operations that have not ended: `running`, `recovering`, or `cancelling`. Default: `false`. |
| `operationId` | query | string | No | Return only this operation. Only this read includes `parts` and `files`. `limit` and `active` are ignored. |
| `fileLimit` | query | integer | No | With `operationId`: how many entries of `files` to return, `1` to `200`. Default: `50`. |
| `fileOffset` | query | integer | No | With `operationId`: the position in `files` where the page starts. Default: `0`. |

Unknown parameters are ignored.

Operations that have not ended come first, then the ended ones, newest first in
each group. Ended operations are listed for 7 days, and the latest ended run of
each job is always listed. You can read an operation with `operationId` for as
long as its record exists.

Replies are cached for 5 seconds, so request the list or the operation every
5 seconds while a job runs. A start call, a cancellation, and the end of a job
clear the cache.

### Response

A list read of one corpus build that is embedding its first category, with two
files skipped:

```json
{
  "serverTime": "2026-12-03T10:00:19Z",
  "operations": [
    {
      "operationId": "cb_1796292000_05a5a3d3",
      "type": "corpus_build",
      "status": "running",
      "statusText": "Embedding documents for legal: 31 of 58 (category 1 of 3)",
      "step": "EMBED_DOCUMENTS",
      "stepIndex": 3,
      "steps": [
        {
          "name": "READ_FILES",
          "status": "partially_succeeded",
          "startedAt": "2026-12-03T10:00:00Z",
          "finishedAt": "2026-12-03T10:00:15Z",
          "progress": { "completed": 118, "failed": 2, "total": 120, "unit": "files" }
        },
        {
          "name": "PREPARE_DATABASE",
          "status": "succeeded",
          "startedAt": "2026-12-03T10:00:15Z",
          "finishedAt": "2026-12-03T10:00:16Z"
        },
        {
          "name": "EMBED_DOCUMENTS",
          "status": "running",
          "startedAt": "2026-12-03T10:00:16Z",
          "progress": { "completed": 31, "failed": 0, "total": 58, "unit": "documents" },
          "category": "legal",
          "categoryIndex": 1,
          "categoryTotal": 3
        },
        { "name": "BUILD_SEARCH_INDEX", "status": "pending" },
        { "name": "ANALYSE_CATEGORIES", "status": "pending" },
        { "name": "FINALIZE", "status": "pending" }
      ],
      "progress": { "percent": 53 },
      "startedBy": "root",
      "createdAt": "2026-12-03T10:00:00Z",
      "updatedAt": "2026-12-03T10:00:16Z",
      "lastProgressAt": "2026-12-03T10:00:18Z",
      "lastHeartbeatAt": "2026-12-03T10:00:18Z",
      "staleAfterSeconds": 120,
      "cancellable": false,
      "retryable": false,
      "notes": [
        { "kind": "files_skipped", "at": "2026-12-03T10:00:15Z", "failed": 2 }
      ],
      "eta": null
    }
  ]
}
```

A field that does not apply is left out. A field that applies is always sent,
even when its value is `0`, `false`, or an empty list. Only `progress.percent`
and `eta` can be `null`.

| Field | Type | Description |
|-------|------|-------------|
| `serverTime` | string | The time of the database when the reply was built. Compare the other times with this one, not with the clock of your machine. |
| `operations` | object[] | The operations. A read with `operationId` returns a list of one. |

Each object in `operations` has these fields:

| Field | Type | Description |
|-------|------|-------------|
| `operationId` | string | The ID of the job. See [Start a job](#start-a-job). |
| `type` | string | `corpus_build`, `strategize`, or `orchestrate`. |
| `status` | string | `running`, `recovering`, `cancelling`, `succeeded`, `partially_succeeded`, `failed`, or `cancelled`. The last four are final. See [Statuses](#statuses). |
| `statusText` | string | An English sentence that describes the state. Show it, but do not parse it. |
| `step` | string | The step that runs now, or the last step reached. |
| `stepIndex` | integer | The position of `step` in `steps`, counted from `1`. It does not go back while the job runs, not even after a restart. |
| `steps` | object[] | Every step of the job, in order. See [Steps](#steps). |
| `progress.percent` | integer \| null | The progress of the whole job, `0` to `100`. Show it as the progress bar of the job. It never goes down, not even after a restart. It is `100` only when the job ends `succeeded` or `partially_succeeded`. A job that ends `failed` or `cancelled` keeps the value it had. `null` while it cannot be computed. |
| `counts` | object | Knowledge graph builds only. The number of parts per status: `pending`, `running`, `restarting`, `split`, `succeeded`, and `failed`, plus `total`. |
| `passagesPerMinute` | integer | Knowledge graph builds only, until the build ends. The sum of `passagesPerMinute` of the running parts, `0` when no part reports a rate. |
| `startedBy` | string | The user who started the job, when the token of the start call names a user. |
| `createdAt` | string | When the start call was accepted. This is also the start time. A restart does not change it. |
| `updatedAt` | string | When the saved status or step last changed. |
| `finishedAt` | string | When the job ended. Only on final operations. |
| `lastProgressAt` | string | When a count last moved, or a step last started or ended. For a knowledge graph build, also when a running part last moved. Equal to `createdAt` until then. |
| `lastHeartbeatAt` | string | When the job last reported that it is alive, every 40 seconds, even when no count moves. |
| `staleAfterSeconds` | integer | `120`, until the job ends. See [Slow jobs versus unresponsive jobs](#slow-jobs-versus-unresponsive-jobs). |
| `waitingFor` | string | Corpus builds only, while they wait for the File Parser: `file_parser`. See [Corpus build progress](corpus-build.md#corpus-build-progress). |
| `waitingSince` | string | With `waitingFor`: when the last file finished. |
| `filesQueued` | integer | With `waitingFor`: the files the File Parser reports as queued and not started. Can be `0`. |
| `cancellable` | boolean | `true` for a knowledge graph build that is `running` or `recovering` and has no cancellation request yet. Always `false` for the other two jobs. See [Cancel an orchestration](orchestration.md#cancel-a-knowledge-graph-build). |
| `retryable` | boolean | `true` when the job ended `failed`, `partially_succeeded`, or `cancelled`, and you can start it again with the same start call. See [After a job ends](#after-a-job-ends). |
| `error` | object | Only when `status` is `failed`: `errorCode`, `message`, and `step`, the step that failed. See [After a job ends](#after-a-job-ends). |
| `notes` | object[] | Events of the run, oldest first, the latest 50. See [Notes](#notes). |
| `files` | object[] | Corpus builds and knowledge graph builds, read with `operationId`. The files that were skipped. See [Files](#files). |
| `nextFileOffset` | integer | The `fileOffset` of the next page of `files`, while more files remain. |
| `parts` | object[] | Knowledge graph builds, read with `operationId`. See [Parts](orchestration.md#parts). |
| `partsTruncated` | boolean | With `parts`: `true` when more than 50 parts qualified and the list was cut. |
| `eta` | null | Always `null`. Time remaining is not reported. |

| Status Code | Meaning |
|-------------|---------|
| `200` | Operations returned |
| `400` | A parameter is out of range, or not a number or a boolean |
| `401` | Authentication failed |
| `403` | No database access |
| `404` | `project` is not the project that the service runs against, or the `operationId` is unknown. `errorCode` is `NOT_FOUND`. A restart of the AutoGraph service never causes it. |
| `503` | AutoGraph cannot read its job records, or the read takes longer than 3 seconds. `errorCode` is `RESOURCE_NOT_READY`. While the AutoGraph service restarts, the reply can also be plain text without `errorCode`. Keep the last reply and send the request again. |

### HTTP Example

```bash
curl -G \
  -H "Authorization: Bearer <token>" \
  -d "active=true" \
  https://<EXTERNAL_ENDPOINT>:8529/autograph/{service_id_postfix}/v1/projects/my_project/operations
```

Read one operation with its parts and files:

```bash
curl -G \
  -H "Authorization: Bearer <token>" \
  -d "operationId=orch_1796299200_c4d5e6f7" \
  https://<EXTERNAL_ENDPOINT>:8529/autograph/{service_id_postfix}/v1/projects/my_project/operations
```

### Files

A corpus build lists the files that could not be read, and the files that were
skipped after they were read. The list is also filled when the build fails
because no file could be read.

A knowledge graph build lists the files the File Parser could not read inside a
part, for parts that were built and for parts that failed. This can happen
after a corpus build without skipped files, because the knowledge graph build
reads every file again. At most 1,000 files per part are listed. A part that
was tried more than once lists the files of its last attempt. A split part
lists the files of its pieces.

| Field | Type | Description |
|-------|------|-------------|
| `fileId` | string | The File Manager ID. |
| `fileName` | string | The original file name. |
| `category` | string | The category of the file. |
| `partId` | string | Knowledge graph builds only: the part that skipped the file. |
| `status` | string | Always `failed`. |
| `error` | object | `errorCode` and `message`. See [Skipped files](#skipped-files). |

### Notes

Every note has `kind` and `at`, plus the fields of its kind:

| `kind` | Other fields | When |
|--------|--------------|------|
| `files_skipped` | `failed` | Files were skipped, `failed` is how many. A corpus build adds it when `READ_FILES` ends with unreadable files, and again when `EMBED_DOCUMENTS` ends with skipped files. A knowledge graph build adds it when a part ends with unreadable files. |
| `part_restarted` | `partId`, `category`, `attempt`, `maxAttempts` | A part is started again. `attempt` is the number of the next start. |
| `part_split` | `partId`, `category`, `splitInto` | The pieces of a part that is too large were planned. |
| `part_failed` | `partId`, `category`, `errorCode` | A part was not built after its last attempt. |
| `resumed_after_restart` | None | The AutoGraph service restarted and picked the operation up again. |
| `cancel_requested` | None | A cancellation of the knowledge graph build was requested. |

## Statuses

An operation has one of the following statuses, depending on the state of the
job.

| `status` | Meaning |
|----------|---------|
| `running` | The job is running and regularly reports that it is alive. |
| `recovering` | Corpus builds and knowledge graph builds only. The AutoGraph service restarted and has not picked the job up yet. See [After a service restart](#after-a-service-restart). |
| `cancelling` | Knowledge graph builds only. A cancellation was requested and the build has not stopped yet. |
| `succeeded` | The job did all its work. |
| `partially_succeeded` | A corpus build finished, but files were skipped or a category could not be analyzed. A knowledge graph build ended with some parts built and some not built. |
| `failed` | The job stopped with an error, was stopped automatically, or could not be resumed after a restart. A knowledge graph build in which every part failed is also `failed`. |
| `cancelled` | Knowledge graph builds only. A cancellation ended the build. It has no `error`. |

A failed operation does not run again, with one exception: a corpus build that
failed with `FILE_PARSER_TIMEOUT` or `FPS_RECOVERY_INTERRUPTED` can show
`running` again after the next restart of the AutoGraph service.

## Steps

Every step has a `name` and a `status`. A step that has started has
`startedAt`, and a step that has ended has `finishedAt`. Steps that count
something have a `progress` object with `completed`, `failed`, `total`, and
`unit`, all four sent, even when `0`.

| Step `status` | Meaning |
|---------------|---------|
| `pending` | Not started yet. |
| `running` | Runs now. The current step stays `running` while the operation is `recovering` or `cancelling`. |
| `succeeded` | Ended without failures. |
| `partially_succeeded` | Some files, topics, categories, or parts failed, and the step went on. |
| `failed` | The job failed in this step. |
| `cancelled` | A cancellation ended the step. |
| `skipped` | The step had nothing to do. It has no times and no `progress`. |
| `not_run` | The job ended without running the step. |

When an operation ends `failed` or `cancelled`, the steps after the current one
are `not_run`.

The steps of each job, their `progress`, and how `progress.percent` is computed
are described with the job:

- [Corpus build](corpus-build.md#corpus-build-progress)
- [Strategy generation](rag-strategizer.md#strategy-generation-progress)
- [Knowledge graph build](orchestration.md#knowledge-graph-build-progress),
  including its [parts](orchestration.md#parts)

## Slow jobs versus unresponsive jobs

AutoGraph does not end a job because it is slow. To tell whether a `running`
job is slow or no longer responding, compare its times:

- `lastProgressAt` is old and `lastHeartbeatAt` is recent: the job is alive but
  slow, for example while it waits for the File Parser.
- `serverTime` minus `lastHeartbeatAt` is more than `staleAfterSeconds`: the job
  has not reported for too long and may no longer be running.

A slow job needs no action. A job that no longer reports was usually
interrupted by a restart of the AutoGraph service, see
[After a service restart](#after-a-service-restart). A knowledge graph build can
also be cancelled at any time before it ends, see
[Cancel an orchestration](orchestration.md#cancel-a-knowledge-graph-build).

## After a service restart

When the AutoGraph service restarts, it takes about 2 to 2.5 minutes before it
notices that a job was interrupted. During that time, the operation still shows
`running`, but `lastHeartbeatAt` stops changing. What happens next depends on
the job:

- **Corpus build:** Continues where it stopped if it had already sent its files
  to the File Parser. Otherwise, it fails with `SERVICE_RESTARTED`, and you
  start it again. See [Corpus build](corpus-build.md#after-a-service-restart).
- **Strategy generation:** Never continues. It fails with `SERVICE_RESTARTED`,
  and you start it again. See
  [Strategy generation](rag-strategizer.md#after-a-service-restart).
- **Knowledge graph build:** Continues where it stopped, and the parts keep
  being built in the meantime. If it does not continue within 3 hours, it fails
  with `SERVICE_RESTARTED`. See
  [Knowledge graph build](orchestration.md#after-a-service-restart).

## After a job ends

| `status` | What to do |
|----------|------------|
| `succeeded` | Nothing. |
| `partially_succeeded`, corpus build | Read the operation with `operationId` to see the skipped files in `files`, and add them as described in [Skipped files](#skipped-files). |
| `partially_succeeded`, knowledge graph build | Read `parts` to see which parts were not built and why. If `retryable` is `true`, send the same start call again. It builds only the partitions that are not yet in the knowledge graph, see [Trigger Orchestration](orchestration.md#build-the-knowledge-graph). |
| `failed` | Read `error.errorCode`, see [Error codes](#error-codes), and fix the cause. If `retryable` is `true`, start the job again with the same start call. |
| `cancelled` | Knowledge graph builds only. If `retryable` is `true`, start the build again with the same start call to finish it. It builds only the partitions that are not yet in the knowledge graph. |

`retryable` is `false` while a newer run of the same job exists, and always for
a knowledge graph build that targeted `file_ids`, because building the same
files again would add their data twice. It is also `false` for a knowledge graph
build that failed because the project has no strategies: generate strategies
first, see [RAG Strategizer](rag-strategizer.md).

### Error codes

`errorCode` appears in `error` of a failed operation, in `error` of a failed
part or skipped file, and in `failedCategories` of the `ANALYSE_CATEGORIES` step
of a corpus build. Treat a code you do not know like `UNKNOWN_ERROR`. The codes
of failed operations and failed parts are described with the job. The corpus
build table also gives the status that the job status endpoint reports:

- [Corpus build](corpus-build.md#build-error-codes)
- [Strategy generation](rag-strategizer.md#strategy-generation-progress)
- [Knowledge graph build](orchestration.md#error-codes)

#### Skipped files

The `errorCode` of each entry in `files`:

| `errorCode` | Meaning |
|-------------|---------|
| `FILE_NOT_FOUND` | The file was not found in storage. |
| `UNSUPPORTED_FORMAT` | The file type is not supported, or the file has no content at all. A file with content but no text is `NO_EXTRACTABLE_TEXT`. |
| `ENCRYPTED_FILE` | The file is password-protected. |
| `CORRUPTED_FILE` | The file is damaged and could not be opened. |
| `FILE_TOO_LARGE` | The file is over the size limit of the File Parser. |
| `PARSE_LIMIT_EXCEEDED` | The file has too many pages, would take too long to read, or, in a knowledge graph build, has more than 64 MiB of text. |
| `IMAGE_LIMIT_EXCEEDED` | Knowledge graph builds only: the file has more images than can be read. |
| `NO_EXTRACTABLE_TEXT` | No readable text was found, for example in a scanned image. |
| `FILE_PARSER_TIMEOUT` | Knowledge graph builds only: the File Parser did not finish reading the file in time. |
| `FILE_PARSER_UNAVAILABLE` | Knowledge graph builds only: the File Parser could not be reached, or refused the work. |
| `STORAGE_FILE_TOO_LARGE` | Corpus builds only: the text of the file is too large to store for this build. |
| `FILE_PARSE_FAILED` | The file could not be read for another reason. On a knowledge graph build, `message` gives the reason of the File Parser. |
| `UNKNOWN_ERROR` | Corpus builds only: the text of the file could not be saved. |

For the limits of the File Parser, see [Limitations](limitations.md).

To add a file that a corpus build skipped, fix it, upload it to its category
again, and build the category with `incremental: true`, see
[Incremental Builds](corpus-build.md#incremental-builds). Without
`incremental: true`, a category that has data in the knowledge graph is refused
with `REBUILD_NOT_ALLOWED`. If it has none yet, its corpus data and strategies
are deleted, and the corpus data is rebuilt.

A knowledge graph build does not build a partition again once it is in the
knowledge graph. To add a file that it skipped, fix the file, replace the
document, and build the knowledge graph for the changed document, see
[Replace documents](../incremental-graph-updates/api-reference.md#replace-documents).

## Job status endpoints versus operations list

Each job also has its own status endpoint:
[`GET /v1/corpus/builds/{corpus_build_id}`](corpus-build.md#monitor-a-corpus-build),
[`GET /v1/rag-strategizer/jobs/{strategize_job_id}`](rag-strategizer.md#monitor-a-strategizer-job),
and [`GET /v1/orchestrate/{orchestration_id}`](orchestration.md#monitor-a-knowledge-graph-build).
These endpoints keep their fields. The status endpoint of a knowledge graph
build holds only the latest run, in memory. The operations list keeps runs after
a restart and after the next run of the same job starts. The status endpoints
also report some outcomes differently from the operations list:

| Outcome | Operations list | Job status endpoint |
|---------|-----------------|---------------------|
| Corpus build with skipped files | `partially_succeeded` | `completed` with `errorCode: FILE_PARSER_PARTIAL_FAILURE` |
| Knowledge graph build with some parts not built | `partially_succeeded` | `failed` |
| Knowledge graph build stopped automatically | `failed` with the code of the stop, see [Error codes](orchestration.md#error-codes) | `failed` |
| Failed strategy generation | `failed`, and the percent stays what it was | `failed` with `progress: 0` |
