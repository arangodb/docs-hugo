---
title: AutoGraph Limitations
menuTitle: Limitations
description: >-
  Known limitations of the AutoGraph API
weight: 24
---
{{< tag "Agentic AI Suite" >}}

## File uploads and processing

The API performs no checks when files are uploaded, whereas the data platform
web interface does. The API neither validates the file format nor the file size,
and files are stored successfully regardless.
All restrictions are applied later during the corpus build, and a file that
cannot be processed is skipped at that point rather than rejected on upload.

- **No format check**: The parser identifies a file by its contents rather
  than by its name. Formats other than the [supported ones](_index.md) are
  parsed and imported without complaint, although no downstream stage is
  designed or tested for them.
- **No size check**: A file that exceeds the maximum size is stored
  successfully and is only skipped once the build reaches it (see
  `FILE_TOO_LARGE` below).
- **No chunked or resumable uploads**: Each file has to be transferred to the
  [File Manager](../../file-manager/_index.md) in a single
  `multipart/form-data` request.
- **Only one upload path**: Files reach a build through the File Manager, and a
  build selects them with the category labels in `categories`. Selecting them by
  `file_ids` still works but is deprecated in favor of `categories`. The
  direct upload with `POST /v1/import-multiple` is deprecated as well and cannot
  carry an upload on its own, as a call deletes what the previous one staged and
  a staged file only reaches the build if it also exists in the File Manager
  under an ID of its own. See [Import Files](importing-files.md).

### Files skipped in the build

In each of the following cases, the file is skipped, and the build goes on with
the other files. A corpus build finishes with the status `completed` and
`error_code: FILE_PARSER_PARTIAL_FAILURE`, unless no file can be read at all,
see `FILE_PARSER_NO_SUCCESS` in
[Build error codes](corpus-build.md#build-error-codes). Its `message` names up to
five of the skipped files. A knowledge graph build continues without the file.
To see every skipped file with the reason, read the build in the
[operations list](job-progress.md#files). It gives each file the code from the
table below, or from
[Files that do not fit into the working space](#files-that-do-not-fit-into-the-working-space).

#### Files that cannot be read

| Case | What happens | Code |
|---|---|---|
| Files larger than 100 MiB | The file is too large to be read. Its size is checked before it is downloaded. | `FILE_TOO_LARGE` |
| Password-protected files | The file cannot be opened without its password, and there is no way to provide it. This applies to PDF, Word, PowerPoint, Excel, and OpenDocument files. | `ENCRYPTED_FILE` |
| Damaged files | The file cannot be opened, for example a PDF that does not load, or a Word, PowerPoint, or EPUB file with missing or broken parts. Nothing of the file is added. | `CORRUPTED_FILE` |
| UTF-16 or UTF-32 text files without a byte order mark | Without a byte order mark, such a file looks like binary data and is rejected. Save the file with a byte order mark to have it read correctly. For other text encodings, see [Files imported with degraded content](#files-imported-with-degraded-content). | `UNSUPPORTED_FORMAT` |
| Files without text | The file is read, but contains no text, for example a document without words, a blank scan, or slides with photos and no words. A document whose only text is the same line on every page counts as well, because that line is treated as a page header and removed. | `NO_EXTRACTABLE_TEXT` |
| Very large scanned PDFs | A file is skipped if its estimated reading time is over six hours. The estimate is made before reading starts. A scanned page takes about ten times as long as a page with selectable text. A fully scanned PDF reaches the limit at around 1,400 pages, or at around 700 pages if each page holds more images than a single scan. In a PDF that mixes both kinds of pages, only the scanned pages count as slow. | `PARSE_LIMIT_EXCEEDED` |
| Very large PDFs with selectable text | Knowledge graph builds of FullGraphRAG partitions only. The same six-hour limit is reached at around 14,000 pages. For VectorRAG partitions, the number of pages never causes such a PDF to be skipped. | `PARSE_LIMIT_EXCEEDED` |
| PDFs with more than 100,000 pages | A PDF can have at most 100,000 pages, however long it would take to read. | `PARSE_LIMIT_EXCEEDED` |
| More than 200 images, or more than 512 MiB of images, in one document | Knowledge graph builds only, and only if image extraction is enabled. The images are counted while the file is read, so the file is skipped partway through. | `IMAGE_LIMIT_EXCEEDED` |
| Text larger than 64 MiB | Knowledge graph builds only. The text read from one file can be at most 64 MiB. | `PARSE_LIMIT_EXCEEDED` |

#### Files that do not fit into the working space

A corpus build stores the text read from the files in a working space of
256 MiB by default before it adds the text to the corpus. If the space stays
full and nothing more fits, the files that are still waiting are skipped with
the code `STORAGE_FILE_TOO_LARGE`. A file whose text alone is larger than the
space is skipped the same way.

### Files imported with degraded content

The following cases never cause a failure. The file is imported, the build
succeeds, and the content is degraded. Except where noted, no warning and no
error is raised.

| Case | What happens |
|---|---|
| Scanned documents in a non-Latin script | Text recognition ships with English training data only. Scanned Japanese, Arabic, Hindi, or Russian documents produce unusable text, which is then added to the knowledge graph. Scans in a Latin script are recognized largely correctly, with degraded accents. Digital PDFs with a genuine text layer are unaffected in any language. |
| PowerPoint presentations consisting of diagrams | Charts, SmartArt, and drawn shapes are not read. Slide titles, body text, and native tables are read. |
| Word documents with content in charts | Text in charts and SmartArt is not read. Body text, tables, and embedded photographs are read. The chart itself is preserved as an extracted image if image extraction is enabled. |
| `.txt` and `.md` files in a legacy 8-bit encoding | ISO-8859-1 files retain their accented characters. Windows-1252 files lose their typographic quotation marks and dashes, which arrive as invisible control characters and are subsequently stripped. A warning that the file is not cleanly decodable is written to the service log. |

### Image extraction

Image extraction is available at the complexity levels `high` and
`very_high` and applies to FullGraphRAG clusters, for which it can be set
per cluster.

At `high`, only the top 75% of the clusters are assigned FullGraphRAG, ranked
by the complexity of their content. The remaining clusters return no images
although image extraction is enabled. How many clusters this affects depends on
their total number because the cutoff is rounded, but it is roughly 25%.
At `very_high`, every cluster is a FullGraphRAG cluster and none are left out.

Enabling image extraction does not guarantee that images are extracted. A
document from which the parser can extract no image is imported without any, on
an otherwise successful parse and without a warning.

Images smaller than 32 pixels on a side are discarded as decorative elements
such as icons and bullets, together with the placeholder marking their position
in the text.

## Long-running jobs

Corpus builds, strategy generation, and knowledge graph builds run in the
background. You can track them in the [operations list](job-progress.md), with
the following limits:

- **No time estimate**: The operations list shows how far a job is, but not how
  long it still takes.
- **Only knowledge graph builds can be cancelled**: Corpus builds and strategy
  generation always run until they end. See
  [Cancel an orchestration](orchestration.md#cancel-a-knowledge-graph-build).
- **Not every job survives a restart**: When the AutoGraph service restarts,
  strategy generation always fails, and a corpus build fails if it had not sent
  its files to be read yet. You have to start them again. See
  [After a service restart](job-progress.md#after-a-service-restart).
- **Knowledge graph builds end after 4 days**: A build that is still running
  after 4 days fails with `MAX_DURATION_EXCEEDED`. What was built until then
  stays in the knowledge graph, and starting the build again builds the rest.
