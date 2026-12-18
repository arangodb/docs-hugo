---
title: What's new in the data platform
menuTitle: Release notes
group: Reference
weight: 510
description: >-
  Features and improvements released for the Contextual Data Platform
pageToc:
  maxHeadlineLevel: 2
---
## v4.4.0 (December 2026)

This release adds live progress reporting for AutoGraph jobs, support for
role-based access control (RBAC) for ArangoDB in GraphML, optimized graph
loading in Graph Analytics with RBAC turned on, and improved navigation in the
web interface.

### AutoGraph

{{< tag "Agentic AI Suite" >}}

- **Job progress**: You can now follow your Corpus Graph, strategy generation,
  and Knowledge Graph jobs while they run. The web interface shows which step a
  job is on, how much is already done, and when it last reported, so you can
  tell that a long job is still working. Files that cannot be read are skipped
  and listed with the reason, while the rest are still processed. If a job
  fails, you see why and what to do next. The same information is available in
  the API with the new `GET /v1/projects/{project}/operations` endpoint. See
  [Track the progress of a build](../autograph/web-interface.md#track-the-progress-of-a-build)
  and [Job progress](../autograph/reference/job-progress.md).

### GraphML

{{< tag "Agentic AI Suite" >}}

- **Support for RBAC for ArangoDB**: GraphML now works with RBAC for ArangoDB
  turned on, which resolves a known limitation of v4.3.0. GraphML checks that
  you have permission for the data you want to work with, for example, when you
  train a model or run a prediction. In addition to an AI services role, you
  need permissions for the `arangopipe` database and for the data your jobs
  read and write. See [GraphML RBAC](../graphml/rbac.md).

### Graph Analytics

{{< tag "Agentic AI Suite" >}}

- **Improved graph loading with RBAC**: Graph loading is now optimized for
  deployments with RBAC turned on. This addresses the performance limitation
  noted in v4.3.0.

### Web interface

- **Easier navigation**: You can search the sidebar for pages, running apps,
  and databases, and switch to a database directly from the results. The
  database selector shows your recently used databases first, so you can
  quickly return to the ones you work with most. If you don't have access to
  any database yet, an alert lets you know.

### Notebooks

{{< tag "Agentic AI Suite" >}}

- **JavaScript package tools removed**: The notebook image no longer includes
  the JavaScript package tools `npm` and `npx`. The latest npm release ships a
  component with known high severity vulnerabilities and no fixes available, so
  both tools have been removed to keep the image secure. Python is not
  affected. All shipped notebooks and Python packages work as before.

### Known issues and limitations

- The [Cypher to AQL](../cypher-to-aql.md) service does not support RBAC.
- If you cancel a Knowledge Graph build in AutoGraph and then click
  **Start again**, the remaining parts are built by a single importer instead
  of the number you chose at the start. Therefore, the rest of the build takes
  longer.

## v4.3.0 (November 2026)

This release adds role-based access control to the data platform and replaces
the query generation in the Query Editor with a new AQLizer that can also
optimize queries.

{{< warning >}}
Upgrading to v4.3.0 requires two additional steps: turning on RBAC enforcement
before the upgrade, and assigning AI services roles to users after it.
Otherwise, users cannot use the AI services. See
[Upgrade the version of the data platform](../install-and-upgrade/upgrade-version.md).
{{< /warning >}}

### Role-based access control (RBAC)

{{< tag "Platform Suite" "Beta" >}}

You can now control who can do what in the data platform by assigning roles to
users on the new **Access Control** page in the **Admin** section of the web
interface, or with the HTTP API.

- Roles are predefined, for example for reading data, developing with the
  AI services, or managing secrets. A user can hold several roles.
- You can limit most roles to specific databases, collections, or services.
  Users with the same role can then work on different data.
- RBAC is turned off by default. Once you turn it on, it always applies to the
  AI services; you cannot leave them out. Using RBAC for ArangoDB as well, to
  control access to databases and collections, is optional.
- A role for the AI services does not give access to the data itself; users
  also need a database role or permission.
- With RBAC turned on, new users have no access until you assign them a role.

For more information, see
[Role-Based Access Control](../access-control/rbac.md).

### AQLizer

{{< tag "Agentic AI Suite" "Beta" >}}

The AQLizer in the Query Editor of the web interface has been rebuilt and
improved. It now generates AQL queries from questions in natural language and
makes queries, including existing ones, faster.

- Ask a question in natural language to get an AQL query, its results,
  and a short answer. Unlike before, the AQLizer checks its work against
  your data: it uses field names from real documents, validates the query,
  and checks it again when the result comes back empty.
- Submit any AQL query to get a faster version that returns the same results,
  together with a report of what changed.
- Through the API, you can save queries as templates. The AQLizer adapts a
  matching template for similar questions.
- The AQLizer only runs read-only queries, and it runs them with your
  permissions.
- You can use OpenAI, Anthropic, or an OpenAI-compatible endpoint as the
  language model provider.

For more information, see [AQLizer](../aqlizer/_index.md).

### Deprecations

- The [Natural Language to AQL](../natural-language-to-aql/_index.md) service
  is deprecated in favor of the new [AQLizer](../aqlizer/_index.md).

### Known issues and limitations

- GraphML works with RBAC for the AI services, but not yet with RBAC for
  ArangoDB. If you turn on RBAC for ArangoDB, GraphML does not start.
- With RBAC turned on, the Graph Analytics Engine may experience a performance
  degradation depending on the users' permissions. A fix will follow in a
  subsequent release.
- The [Cypher to AQL](../cypher-to-aql.md) service does not support RBAC.

## v4.2.0 (November 2026)

This release makes the web interface easier to navigate and improves the
AutoGraph Studio experience, along with bug and security fixes. It includes all
features of [v4.2.0-beta](#v420-beta-october-2026), now with improved
stability, and adds multiple improvements for project management in
AutoGraph Studio.

### AutoGraph Studio

{{< tag "Agentic AI Suite" >}}

- Projects can be deleted and created again under the same name, and the new
  project builds its Knowledge Graph on the first attempt without manual
  cleanup.
- Document updates complete in full even when AutoGraph restarts during the
  update. Only the new file version remains in the graph, so retrieval reflects
  your latest documents.
- Deleting a project removes everything it created and confirms the deletion
  clearly.

### Security

- Improved read-only safeguard for AI-assisted queries: every query the AI runs
  through the MCP Server is checked before it runs, and only queries that read
  data are executed.
- Dependencies are updated with the latest security patches, including eight
  critical and high severity CVE fixes in the MCP Server and a patched
  dependency in the AutoGraph Studio importer.

## v4.2.0-beta (October 2026)

This release makes the web interface easier to navigate and improves the
AutoGraph Studio experience, along with bug and security fixes.

### Web interface

- **Reorganized sidebar**: The sidebar of the data platform web interface is
  organized into clearly labeled sections, so that all features and tools are
  visible and one click away.
- **Secret profile IDs**: The Secrets Manager shows the full ID of each secret
  profile and lets you copy it, so you can reference the profile in API calls
  and notebooks.

### AutoGraph Studio

{{< tag "Agentic AI Suite" >}}

- **Guided first start**: Without any projects, the web interface of AutoGraph
  Studio opens with a short introduction, the supported file types, and a button
  to create your first project.
- **Recovery after restarts**: AutoGraph and the Importer keep track of every
  running job and incremental update. If a service restarts, it resumes its
  unfinished work instead of losing it.
- **Large partitions complete**: A partition that repeatedly runs out of memory
  during import is split into smaller import jobs instead of failing.
- **No duplicates on retry**: A retried import no longer creates duplicate
  relations, and a partition only counts as built once all of its documents
  have been written.
- **Faster query history**: The run history of an AutoRAG retriever loads
  quickly, even with many past questions.
- **Consistent access control**: All search methods now apply the database
  permissions of the user who asks the question.
- **Smoother graph exploration**: The graph stays in view while you customize
  its appearance.
- **Stop button**: The button to stop a running answer in the AutoRAG retriever
  chat displays correctly.

## v4.1.1 (October 2026)

This is a maintenance release with stability and security fixes for AutoGraph.

### AutoGraph

{{< tag "Agentic AI Suite" >}}

- **Larger imports on the same resources**: Building a Knowledge Graph now
  uses less memory, so larger document sets can be imported without running
  out of memory.
- **Accurate status for long builds**: Knowledge Graph builds that take longer
  than an hour are no longer reported as timed out while they are still
  running.
- **Clean project deletion**: Deleting a large project now correctly removes
  all its documents and categories, so a new project with the same name starts
  empty. Deleting a project also no longer shows a misleading error.

## v4.1.1-preview (September 2026)

{{< tag "Limited Release" >}}

This preview release is available to selected customers as part of a Limited Release. 
It is a maintenance release with bug fixes and security improvements.

### AutoGraph

{{< tag "Agentic AI Suite" >}}

- **More accurate answers**: Retrieval no longer matches questions against the
  wrong passages, content from your documents is no longer left out of the graph
  along with its connections, and search stays within the boundaries of each
  project.
- **More reliable builds**: Large document sets and large file uploads no longer
  cause timeouts or failures, builds no longer fail while a valid API key is in
  use, and existing Corpus Graphs can be updated after they have been built.
- **Visible failure causes**: A failed Knowledge Graph build now shows the
  strategy execution summary, so you can see why it failed.

{{< info >}}
The fixes for wrong passages and missing content only apply to new imports.
Graphs built before this release keep the old behavior. If your graph was built
from more than one document, import the content again to get the corrected
result.
{{< /info >}}

### GraphML

{{< tag "Agentic AI Suite" >}}

Prediction jobs no longer remain in the **Pending** state after featurization,
training, and model generation have finished successfully.

## v4.1.0 (August 2026)

### AutoGraph Studio

{{< tag "Agentic AI Suite" >}}

The AutoGraph and GraphRAG web interfaces have been unified into
[AutoGraph Studio](../autograph/web-interface.md), a single
workflow that covers document upload, model configuration, corpus and knowledge
graph building, retriever deployment, and querying your Context Graph.

The workflow has two stages, and the first one can be your finish line:

- **AutoGraph**: Analyzes your documents, builds the Corpus Graph, and generates
  the strategies for the Knowledge Graph. If all you need is the Context Graph,
  you can stop here and explore it in the
  [Graph Visualizer](../graph-visualizer.md)
  or query it directly.
- **AutoRAG**: Optionally
  [deploys retrievers](../autograph/web-interface.md#deploy-an-autorag-retriever)
  on top of that Context Graph, so your agents and applications can
  [ask questions](../autograph/web-interface.md#ask-questions-against-your-context-graph)
  against it.

The terminology has been aligned across the documentation: **Corpus Graph**,
**Knowledge Graph**, and **Context Graph** now refer to distinct artifacts of
the AutoGraph pipeline. The standalone GraphRAG web interface has been removed;
use AutoGraph and the new AutoGraph Studio web interface instead. You can also
use the [Importer](../autograph/importer/_index.md) and
[AutoRAG](../autorag/_index.md) APIs.

### Incremental Graph Updates

{{< tag "Agentic AI Suite" >}}

[Incremental Graph Updates](../autograph/incremental-graph-updates/_index.md)
keep a Knowledge Graph current after it has been built. It is faster and more
efficient than to recreate it, and can significantly reduce the LLM cost and
latency.

In the existing categories of a project, you can add new documents, remove
obsolete ones, and replace changed ones without re-running the corpus build, the RAG Strategizer, and a full
orchestration pass. Existing clusters and strategy profiles are preserved, and
only the documents that actually changed are processed.

AutoGraph also tracks how much a partition with the FullGraphRAG strategy has
changed since its communities were last organized and flags it, so you can
[reorganize](../autograph/incremental-graph-updates/divergence-and-reorganization.md)
it when you choose to. Reorganizing is never automatic.

In this release, incremental updates are available through the
[HTTP API](../autograph/reference/orchestration.md) only.

### File Parser Service

{{< tag "Agentic AI Suite" >}}

A new internal service for converting documents has been added. Both
[AutoGraph](../autograph/reference/_index.md#supported-file-formats) and
the [Importer](../autograph/document-conversion.md#document-conversion-and-supported-formats)
now delegate the conversion of documents into Markdown to the new File Parser
service.

PDF files, including scanned documents that are read using OCR, and some Office
document formats (`.docx`, `.pptx`, `.doc`, `.ppt`) are now officially supported.
The service additionally extracts embedded images together with their
surrounding text (if requested), so that the Importer can pick them up as
[semantic units](../autograph/importer/semantic-units.md). For what each
format guarantees, see
[Document conversion and supported formats](../autograph/document-conversion.md#document-conversion-and-supported-formats).

The new service is designed for horizontal scalability, using two worker tiers,
one for PDF documents and one for everything else, with 3 worker pods per tier
by default. Deployments in AMP run these defaults unchanged. For self-hosted
clusters, see
[Tuning the File Parser](../autograph/document-conversion.md#tuning-the-file-parser-for-self-hosted-deployments).

### File Manager

{{< tag "Platform Suite" >}}

- RAG input files are now organized into
  [scopes](../file-manager/_index.md#organizing-files-with-scopes),
  an ordered list of up to five labels that addresses a file within a database.
  Each service maps its own concepts, such as projects and modules, onto scope
  levels. A file is identified by database, scope, and name, and re-uploading
  the same name into the same scope creates a new version.
- You can attach
  [custom metadata](../file-manager/_index.md#attaching-custom-metadata)
  to uploaded files. The reserved
  [`citable_url`](../file-manager/api.md#the-citable_url-key) key
  lets AutoRAG resolve
  [citations](../autograph/importer/parameters.md#citation-urls)
  back to the original source document.
- You can upload
  [many files in one request](../file-manager/api.md#upload-a-batch-of-rag-input-files),
  up to 100 files and 2 GiB, either with a manifest that places each file
  individually or with one shared scope. The response reports the outcome per
  file, so a batch in which single files fail still stores the rest.
- Files can be [browsed](../file-manager/api.md#browse-scopes)
  as a folder tree: a scope reports its child scopes with their file counts
  along with the files that sit directly in it. Listing files accepts a scope,
  which covers everything below it, and a case-insensitive name search, and it
  returns the latest version of each file instead of the full history.
- Files can be
  [locked](../file-manager/api.md#safe-to-delete) against
  deletion, individually, in bulk, or for a whole scope. Every delete path
  skips a locked file and reports it instead of removing it, which is how
  AutoGraph protects the files that a corpus still references.
- Files can be deleted
  [in bulk](../file-manager/api.md#delete-multiple-files) by
  id or [by the scope](../file-manager/api.md#delete-a-scope)
  that holds them.

For the endpoints and the status code changes, see
[API changes](api-changes.md#file-manager-v0019-to-v0022).

### Container Manager

{{< tag "Platform Suite" >}}

- Services that serve their own HTML interface can be registered as
  [Apps](../container-manager/apps.md). An App appears in the
  platform's Apps catalog and is rendered embedded in the web interface, which
  is useful for custom dashboards, admin panels, and interactive tools next to
  your data.
- [Node.js 22](../container-manager/package-code.md#example-nodejs-project)
  is now available as a base image (`node22base`) for code-based deployments
  via the API, alongside the Python variants.

## v4.0.2 (May 2026)

This is a maintenance release.

### Container Manager

{{< tag "Platform Suite" >}}

The [Container Manager](../container-manager/_index.md)
base images (base, PyTorch, and cuGraph variants) have been updated to Python 3.12;
service packages must now target Python 3.12. The release also includes
security fixes.

## v4.0.1 (May 2026)

This release contains improvements and refinements to features introduced in v4.0.0.

### AutoGraph

{{< tag "Agentic AI Suite" >}}

- Corpus build failures caused by the LLM or embedding provider now surface a
  machine-readable [`error_code`](../autograph/reference/corpus-build.md)
  on the build status response (authentication failed, permission denied,
  rate limited, quota exceeded, or API key missing), so clients can react to
  each case instead of parsing free-text messages. The
  [error reference](../autograph/reference/error-handling.md)
  also adds HTTP `429` (provider rate-limited or quota exhausted), expands
  the meanings of `401` and `403` to cover LLM provider auth and permission
  failures, and explains why an accepted (`202`) async job can still fail
  later.
- The new Known Limitations section in the
  [error reference](../autograph/reference/error-handling.md)
  documents two important behaviors: citation extraction and `SemanticUnits`
  linking are not yet automatic (you provide `citable_url` and run your own
  post-processing); and VectorRAG partitions cannot serve Global or Local
  queries because they skip entity and community extraction.
- The [RAG Strategizer](../autograph/reference/rag-strategizer.md)
  response is documented more precisely: `rag_partition_id` suffixes
  (`_a` = FullGraphRAG, `_b` = VectorRAG), the full list of FullGraphRAG
  importer tunables returned in `parameters`, empty `entity_types` for
  VectorRAG clusters, and an `entity_generation_error` field that appears
  when LLM-driven entity-type generation fails for a cluster.

### Importer

{{< tag "Agentic AI Suite" >}}

- The Importer now auto-detects each chat model's context window and picks a
  sensible completion-token cap, so common OpenAI models (GPT-4o, GPT-4 Turbo,
  GPT-5.4 Nano, o1, o3) work without manual tuning. New environment variables
  (`CHAT_MAX_COMPLETION_TOKENS`, `CHAT_MODEL_CONTEXT_TOKENS`,
  `GRAPHRAG_LLM_PROMPT_TOKEN_BUDGET`) let you override the defaults for
  private fine-tunes or sparse graphs. See
  [LLM configuration](../autograph/importer/llm-configuration.md#token-budget-for-chat-models).
- Before each chat call, the Importer re-tokenizes the actual prompt and
  truncates it if it would exceed the model's window, so jobs no longer fail
  with `context_length_exceeded` on long prompts.
- The Importer now auto-detects newer OpenAI models that require
  `/v1/responses` (for example `gpt-5.4-pro`, `o3-pro`), retries the call via
  the [Responses API](../autograph/importer/llm-configuration.md#openai-responses-api-fallback),
  and caches the result so subsequent calls skip the failing chat-completion
  attempt.
- Provider errors during graph build are mapped to short remediation messages
  (insufficient quota, invalid API key, rate limit, timeout, 5xx, context
  length exceeded) and stored on the service status, so operators see
  actionable text instead of raw SDK output.
- The model used for image description during semantic-unit processing is now
  configurable via the
  [`MULTIMODAL_MODEL`](../autograph/importer/semantic-units.md#image-description-model)
  environment variable (default `gpt-4o-mini`), and it honors the same token
  budget and Responses API settings as the rest of the pipeline.

### Retriever (now AutoRAG)

{{< tag "Agentic AI Suite" >}}

- Response [caching](../autorag/parameters.md#use_cache)
  (`use_cache: true`) now works for every query type (`GLOBAL`, `LOCAL`,
  `UNIFIED`, and `CUSTOM`); previously only some query types could be cached.
- [`show_citations`](../autorag/parameters.md#show_citations)
  is documented as a no-op in Deep Search (`use_llm_planner=true`) and
  `GLOBAL` queries, because those modes always strip citations regardless of
  the flag. The parameter still applies to `LOCAL`, `UNIFIED`, and `CUSTOM`
  queries.
- For `CUSTOM` queries, an individual tool's own `show_citations: false`
  configuration can suppress citations from that tool's results even when the
  request-level flag is `true`, so you can mix citation behavior across the
  components of a custom retriever.

### Default AI models

{{< tag "Agentic AI Suite" >}}

Default OpenAI chat model upgraded from `gpt-4o` to the
GPT-5.4 family. The [Importer](../autograph/importer/llm-configuration.md)
and [Retriever](../autorag/llm-configuration.md) now default
to `gpt-5.4-nano`; the
[Natural Language to AQL](../natural-language-to-aql/setup.md)
service (AQLizer) defaults to `gpt-5.4`. [Ada](../ada/_index.md) also
adds **Anthropic**, **OpenRouter**, and **Custom Endpoint** as provider options
alongside OpenAI.

### License activation

A new web-based [License Activation portal](../license-management.md) is available for
internet-connected deployments as an alternative to the Platform CLI, with Managed,
Inventory, and Generic modes.

## v4.0.0 (April 2026, General Availability)

The Arango Contextual Data Platform has been officially released and comes with
various improvements and major additions to the unified web interface, the
Platform Suite and the Agentic AI Suite.

The minimum required ArangoDB version is the Enterprise Edition v3.12.9.

### AutoGraph

{{< tag "Agentic AI Suite" >}}

[AutoGraph](../autograph/_index.md) is an automation copilot
that analyzes enterprise documents, discovers natural knowledge domains, and
automatically builds optimized knowledge graphs for intelligent retrieval at scale.

Key features:

- **Automated domain discovery**: Analyzes document relationships and discovers
  natural clusters using graph algorithms, creating specialized RAG partitions per domain.
- **Intelligent RAG strategy selection**: Automatically recommends FullGraphRAG
  or VectorRAG for each domain based on content complexity.
- **Knowledge graph creation**: Transforms documents into structured knowledge graphs
  with entities, relationships, and semantic connections.
- **Natural language querying**: Chat with your knowledge graph using natural language
  to ask questions and retrieve insights from your documents.
- **Web interface**: Streamlined [workflow](../autograph/web-interface.md)
  guides you through document upload, corpus building, strategy generation, knowledge graph
  import, retriever deployment, and chat.

### Ada

{{< tag "Agentic AI Suite" "Beta" >}}

[Ada](../ada/_index.md) is a new AI digital assistant integrated into the Arango
Contextual Data Platform. It lets you interact with your database using natural language,
generate and execute AQL queries, explore collections and data structures, and save reusable
query artifacts through a conversational chat interface.

### Graph Analytics

{{< tag "Agentic AI Suite" >}}

[Graph Analytics](../graph-analytics/_index.md) now includes a web interface
and a new AQL-based data loading API.

- **Web interface**: A new [graphical interface](../graph-analytics/web-interface.md)
  is now available for managing Graph Analytics Engines, loading graphs, running algorithms
  (PageRank, Connected Components, Label Propagation, and more), and monitoring job progress.
  The interface provides an intuitive workflow for engine management, graph loading, algorithm
  execution, job monitoring, and trigger jobs to persist results of algorithms into collections.

- **AQL-based data loading API**: A new API endpoint allows you to import graph data using
  [custom AQL queries](../graph-analytics/api.md#load-data-using-aql-queries).
  Queries are organized into phases that run sequentially, while queries within each phase
  execute in parallel for optimal performance.

### Graph Visualizer

{{< tag "Platform Suite" >}}

The [Graph Visualizer](../graph-visualizer.md) now supports exporting
graph data in CSV format. Export the entire visible canvas, or export nodes and
edges separately with all document attributes included.

### Query Editor

{{< tag "Platform Suite" >}}

The [Query Editor](../query-editor.md) has been extended with the following capabilities:

- **Graph visualization**: If a query returns edges or traversal paths, the
  results are shown by an embedded graph visualizer. You can still switch to a JSON
  view mode of the results.

- **Download results**:
  You can download the results of queries in JSON and CSV format.

- **Syntax highlighting**: AQL queries in the query editor are colorized for
  better readability.

### AQL Optimizer (Reasoner)

{{< tag "Agentic AI Suite" "Beta" >}}

A new **Optimize** button has been added to query tabs for
[AI-powered query optimization](../query-editor.md#generate-and-optimize-queries-aqlizer).
The Reasoner analyzes your AQL query and suggests improvements through a
streaming chat interface with real-time tool call and validation feedback.
This feature requires a license.

### Container Manager

{{< tag "Platform Suite" >}}

The [Container Manager](../container-manager/_index.md) enables you to
deploy and manage custom services directly within the Arango Contextual Data Platform,
running your own applications alongside platform services.

Deploy services by uploading source code packages (`.tar.gz`) or providing Docker
image URLs, with support for Python 3.12 runtimes (including PyTorch and cuGraph
variants). Services can be scoped globally or per-database, with version management
and deployment via [web interface](../container-manager/web-interface.md)
or [API](../container-manager/deploy-api.md).

### File Manager

{{< tag "Platform Suite" >}}

The [File Manager](../file-manager/_index.md) provides a centralized interface
for viewing and managing data stored by platform services, including container
service files, RAG content, and AutoGraph files.

### Secrets Manager

{{< tag "Platform Suite" >}}

The [Secrets Manager](../secrets-manager.md) has been introduced
for managing API keys and credentials across the platform.
Secrets are encrypted at rest and accessible to services via sidecar containers,
with support for bulk operations, import/export, and multiple secret types.

### Monitoring

{{< tag "Platform Suite" >}}

Integrated [Monitoring](../monitoring.md) with Grafana and Prometheus
provides observability for the entire deployment. Both tools are embedded in the
unified web interface with authenticated access for tracking performance metrics,
cluster health, and resource utilization.

### Dashboard

{{< tag "Platform Suite" >}}

A new home screen has been added, providing the following information and actions:

- A cluster respectively single server health overview
- Shard distribution information and rebalancing options
- The cluster maintenance status

### Cypher to AQL (experimental)

{{< tag "Platform Suite" >}}

An experimental service for translating Cypher queries to ArangoDB's query
language AQL has been added. The [`arango-cypher2aql` service](../cypher-to-aql.md)
provides an API for parser-based translation so that you can reuse existing
Cypher knowledge.

## v3.0.0 pre-release 2 (October 2025)

This release includes new features and enhancements for the Contextual Data Platform
web interface as well as the components of the Agentic AI Suite.

The minimum required ArangoDB version has been raised to Enterprise Edition v3.12.6.

### GraphRAG enhancements

{{< tag "Agentic AI Suite" >}}

- **Instant and Deep Search**: New Retriever (now
  [AutoRAG](../autorag/search-methods/_index.md)) search methods
  optimized for different use cases. Instant Search provides fast responses with
  streaming support. Deep Search offers detailed, accurate responses for complex queries
  requiring high accuracy. Both methods are accessible via the API or the
  [AutoGraph web interface](../autograph/web-interface.md#ask-questions-against-your-context-graph).

- **Update Knowledge Graphs**: [Add additional data sources](../autograph/web-interface.md#add-more-documents)
  to existing Knowledge Graphs through the web interface. Upload new files to
  automatically update the Knowledge Graph and underlying collections with new data.

- **Unified LLM provider configuration**: Simplified deployment configuration using
  OpenAI-compatible APIs. Mix and match providers for chat and embeddings (e.g.,
  use OpenRouter for chat and OpenAI for embeddings). Support for OpenAI, OpenRouter,
  Gemini, Anthropic, and any self-hosted LLM with OpenAI-compatible endpoints.

### AQLizer

{{< tag "Agentic AI Suite" "Beta" >}}

The [Natural Language to AQL Translation Service](../natural-language-to-aql/_index.md)
enables you to query your ArangoDB database using natural language or get
LLM-powered answers to general questions. 

You can generate AQL queries from natural language directly in the Query Editor using the
[AQLizer](../natural-language-to-aql/_index.md) mode. More advanced features are available via the API.

### Query Editor

{{< tag "Platform Suite" >}}

A new [Query Editor](../query-editor.md) has been integrated into the
Arango Contextual Data Platform web interface for writing, executing, and managing AQL queries.

Key features:

- **Tabbed interface**: Work on multiple queries concurrently with side-by-side
  query and results views.
- **Query operations**: Run, explain, and profile queries with dedicated buttons
  and result history tracking.
- **Saved queries**: Save and share frequently used queries with all users in the
  database, persisted across sessions.
- **Query monitoring**: View running queries and slow query logs, with the ability
  to kill long-running operations.
- **Flexible viewport**: Drag and drop tabs to reorganize panels horizontally or
  vertically.

### Graph Visualizer enhancements

{{< tag "Platform Suite" >}}

The [Graph Visualizer](../graph-visualizer.md) has been significantly enhanced with
new visual customization capabilities, improved navigation features, and better
performance for exploring large-scale graphs.

Key improvements:

- **Icon assignment**: Assign pictograms to node collections for quick visual
  identification of entity types on the canvas.
- **Theme support**: Create and manage multiple themes to highlight different
  aspects of graph data, with default themes that automatically color different
  collections on the canvas.
- **Shortest path**: Find and visualize the shortest path between two selected
  nodes directly on the canvas.
- **Enhanced tooltips**: Hover over nodes and edges to view document IDs and
  customizable additional attributes without opening the full properties dialog.
- **Bulk selection**: Select all nodes or edges of a specific type (collection)
  from the Legend panel, showing the count of elements per collection.
- **Edge properties view**: View and edit edge properties through a dedicated
  properties dialog with Form and JSON editing modes.
- **Attribute-based styling**: Define conditional styling rules based on document
  attributes to dynamically color and style nodes and edges (e.g., apply colors
  based on genre or other field values).
- **Performance improvements**: Optimized rendering for large graphs with
  millions of nodes and edges.

### Platform Services

{{< tag "Platform Suite" >}}

- **Secrets Manager**: Store secrets like API keys for Large Language Model (LLM)
  for easy use across the Contextual Data Platform. Secrets are encrypted at rest and can be
  accessed by services via a metadata sidecar container.

## v3.0.0 pre-release 1 (July 2025)

This release marks the initial internal launch of the Arango Contextual Data Platform
and its Agentic AI Suite and Platform Suite.

The minimum required ArangoDB version is the Enterprise Edition v3.12.5.

### Introducing the Arango Agentic AI Suite

{{< tag "Agentic AI Suite" >}}

What's included:

- [**GraphRAG**](../autograph/concepts.md):
  Transform unstructured documents into intelligent knowledge graphs and
  natural language querying through the Importer and Retriever (now AutoRAG)
  services.

- [**GraphML**](../graphml/_index.md):
  Apply machine learning to graphs with node classification and
  embedding generation, built on GraphSAGE framework.

- [**Graph Analytics**](../graph-analytics/_index.md):
  Run algorithms like PageRank, Connected Components, and more.

- [**Jupyter Notebooks**](../notebook-servers.md):
  Launch integrated Jupyter notebook servers with pre-installed ArangoDB drivers
  and data science libraries for interactive experimentation.

### Introducing the Arango Platform Suite

{{< tag "Platform Suite" >}}

What's included:

- [**ArangoDB Enterprise Edition**](../../arangodb/_index.md):
  Multi-model database foundation supporting
  graphs, documents, key-value, vector search, and full-text search capabilities.
- **Unified web interface**: Single interface for accessing all
   Contextual Data Platform services and components.
- [**Graph Visualizer**](../graph-visualizer.md):
  Sophisticated web-based interface for interactive graph
  exploration, visual customization, and direct graph editing.
- [**Query Editor**](../query-editor.md):
  Write, run, and analyze AQL queries using an IDE-like interface with tabs,
  result history, query management, and more.
- [**Kubernetes orchestration**](../architecture.md):
  Powered by the official ArangoDB Kubernetes
  Operator for automated deployment, scaling, and management.
- [**Operational features**](../_index.md):
  Enterprise-grade features including high availability and monitoring,
  comprehensive APIs and connectors, and centralized orchestration and
  resource management.
- **Additional services**: Cypher2AQL service for translating graph queries
  written in Neo4j's Cypher query language to ArangoDB's AQL query language
  (experimental)
